package com.omega.insights;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/** The chat assistant's suggested questions: in the database, changed by admins. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class ChatSuggestionTests {

    private static final String SEEDED = """
            {"questions": ["How many HNW customers?", "AUM by segment", "Top 5 holdings by market value",
                           "Market value breakdown by sector", "Accounts opened per month"]}""";

    @Autowired
    MockMvc mvc;

    private ResultActions putQuestions(String json) throws Exception {
        return mvc.perform(put("/api/chat/suggestions").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @AfterEach
    void restore() throws Exception {
        putQuestions(SEEDED).andExpect(status().isOk());
    }

    @Test
    void everyoneReadsTheSeededQuestionsInOrder() throws Exception {
        mvc.perform(get("/api/chat/suggestions").with(AsAdmin.signedInAs("u-alex")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(5)))
                .andExpect(jsonPath("$[0]").value("How many HNW customers?"))
                .andExpect(jsonPath("$[4]").value("Accounts opened per month"));
    }

    @Test
    void anAdminReplacesThem() throws Exception {
        putQuestions("""
                {"questions": ["  AUM   by country ", "Total AUM", "How many HNW customers?"]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0]").value("AUM by country"));
        mvc.perform(get("/api/chat/suggestions"))
                .andExpect(jsonPath("$[1]").value("Total AUM"))
                .andExpect(jsonPath("$[2]").value("How many HNW customers?"));
        putQuestions("{\"questions\": []}").andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void refusesBlankLongAndRepeatedQuestions() throws Exception {
        putQuestions("{\"questions\": [\"AUM by segment\", \" \"]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("empty")));
        putQuestions("{\"questions\": [\"AUM by segment\", \"aum by Segment\"]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(containsString("twice")));
        putQuestions("{\"questions\": [\"" + "x".repeat(201) + "\"]}").andExpect(status().isBadRequest());
        // Nothing was changed by the refused requests.
        mvc.perform(get("/api/chat/suggestions")).andExpect(jsonPath("$", hasSize(5)));
    }

    @Test
    void businessUsersCannotChangeThem() throws Exception {
        mvc.perform(put("/api/chat/suggestions").with(AsAdmin.signedInAs("u-alex"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"questions\": [\"Hello\"]}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/chat/suggestions")).andExpect(jsonPath("$", hasSize(5)));
    }
}
