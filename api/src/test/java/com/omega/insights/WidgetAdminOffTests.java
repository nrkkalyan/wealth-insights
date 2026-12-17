package com.omega.insights;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** As in prod: widgets cannot be switched on or off through the API. */
@SpringBootTest(properties = "omega.widgets.admin-enabled=false")
@AutoConfigureMockMvc
@Import(AsAdmin.class)
class WidgetAdminOffTests {

    @Autowired
    MockMvc mvc;

    @Test
    void switchingWidgetsIsForbidden() throws Exception {
        mvc.perform(put("/api/widgets/price-movers/enabled").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/widgets").param("all", "true")).andExpect(status().isForbidden());
        mvc.perform(get("/api/settings")).andExpect(jsonPath("$['widgets.admin-enabled']").value("false"));
        // Requests here are signed in as an admin: even admins may not, the environment does not allow it.
        mvc.perform(get("/api/session")).andExpect(jsonPath("$.canManageWidgets").value(false));
    }

    @Test
    void theWidgetBuilderIsForbidden() throws Exception {
        mvc.perform(get("/api/widget-builder/options")).andExpect(status().isForbidden());
        mvc.perform(post("/api/widget-builder/widgets").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"t","description":"d","enabled":true,
                                 "spec":{"source":"customers","visual":"kpi","aggregate":"count"}}"""))
                .andExpect(status().isForbidden());
    }

    @Test
    void changingTheChatSuggestionsAndVocabularyIsForbidden() throws Exception {
        mvc.perform(put("/api/chat/suggestions").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"questions\":[\"AUM by segment\"]}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/chat/suggestions")).andExpect(status().isOk());
        mvc.perform(put("/api/chat/vocabulary").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sources\":[]}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/chat/vocabulary")).andExpect(status().isOk());
    }

    @Test
    void theWidgetEditorIsForbidden() throws Exception {
        mvc.perform(get("/api/widget-editor/options")).andExpect(status().isForbidden());
        mvc.perform(get("/api/widget-editor/widgets/top-customers")).andExpect(status().isForbidden());
        mvc.perform(get("/api/widget-editor/widgets/top-customers/changeset")).andExpect(status().isForbidden());
        mvc.perform(post("/api/widget-editor/preview").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visual\":\"kpi\",\"dataQuery\":\"SELECT 1\"}"))
                .andExpect(status().isForbidden());
    }
}
