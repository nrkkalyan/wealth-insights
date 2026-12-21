package com.omega.insights;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * What used to be hard-coded and now comes from the database: the chat's other words for sources and fields, the
 * reply when nothing matches, and which value formats can be parts of a whole.
 */
@SpringBootTest(properties = "omega.test.database=omega_vocabulary_test")
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class ChatVocabularyTests {

    @Autowired
    MockMvc mvc;

    private ResultActions ask(String question) throws Exception {
        return mvc.perform(post("/api/chat").contentType(MediaType.APPLICATION_JSON)
                .content("{\"message\":\"" + question + "\"}")).andExpect(status().isOk());
    }

    private ResultActions change(String json) throws Exception {
        return mvc.perform(put("/api/chat/vocabulary").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @AfterEach
    void restore() throws Exception {
        change("""
                {"sources": [{"code": "customers", "synonyms": ["client"],
                              "fields": [{"name": "segment", "synonyms": []}]}]}""").andExpect(status().isOk());
    }

    @Test
    void theSeededWordsAreInTheDatabaseAndTheBuilderOptions() throws Exception {
        mvc.perform(get("/api/chat/vocabulary").with(AsAdmin.signedInAs("u-alex")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.code == 'customers')].synonyms[0]").value(hasItem("client")))
                .andExpect(jsonPath("$[?(@.code == 'instruments')].synonyms[1]").value(hasItem("stock")))
                .andExpect(jsonPath("$[?(@.code == 'customers')].fields[?(@.name == 'relationship_manager')]"
                        + ".synonyms[0]").value(hasItem("rm")));
        mvc.perform(get("/api/widget-builder/options"))
                .andExpect(jsonPath("$.sources[?(@.code == 'customers')].synonyms[0]").value(hasItem("client")));
        // "client" is a word for customers, and "rm" for the relationship manager.
        ask("number of clients per rm")
                .andExpect(jsonPath("$.result.spec.source").value("customers"))
                .andExpect(jsonPath("$.result.spec.groupField").value("relationship_manager"));
    }

    @Test
    void anAdminTeachesTheAssistantANewWord() throws Exception {
        ask("number of customers by tier").andExpect(jsonPath("$.result.spec.groupField").doesNotExist());
        change("""
                {"sources": [{"code": "customers",
                              "fields": [{"name": "segment", "synonyms": ["  tier ", "wealth band"]}]}]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.code == 'customers')].fields[?(@.name == 'segment')].synonyms[0]")
                        .value(hasItem("tier")))
                // Fields and sources not listed keep their words.
                .andExpect(jsonPath("$[?(@.code == 'customers')].synonyms[0]").value(hasItem("client")));
        ask("number of customers by tier").andExpect(jsonPath("$.result.spec.groupField").value("segment"));
        ask("AUM per wealth band").andExpect(jsonPath("$.result.spec.groupField").value("segment"));
    }

    @Test
    void badWordsAreRefused() throws Exception {
        change("""
                {"sources": [{"code": "customers", "synonyms": ["client, buyer"]}]}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("has a comma")));
        change("""
                {"sources": [{"code": "customers", "synonyms": ["client", "Client"]}]}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("listed twice")));
        change("""
                {"sources": [{"code": "customers", "fields": [{"name": "no_such_field", "synonyms": ["x"]}]}]}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("Unknown field")));
        change("""
                {"sources": [{"code": "planets", "synonyms": ["x"]}]}""")
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/chat/vocabulary").with(AsAdmin.signedInAs("u-alex"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"sources\": []}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void theNoMatchReplyComesFromTheSourcesAndSuggestions() throws Exception {
        ask("zebra crossings in antarctica")
                .andExpect(jsonPath("$.result").doesNotExist())
                .andExpect(jsonPath("$.reply").value(containsString(
                        "Ask about customers, accounts, portfolios, holdings or instruments")))
                .andExpect(jsonPath("$.reply").value(containsString("“How many HNW customers?”")));
    }

    @Test
    void whichFormatsArePartsOfAWholeIsInTheDatabase() throws Exception {
        mvc.perform(get("/api/widget-editor/options"))
                .andExpect(jsonPath("$.formats[?(@.code == 'signedCurrency')].partOfWhole").value(hasItem(false)))
                .andExpect(jsonPath("$.formats[?(@.code == 'currency')].partOfWhole").value(hasItem(true)));
    }
}
