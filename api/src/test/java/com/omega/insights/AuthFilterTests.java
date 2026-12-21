package com.omega.insights;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** AuthFilter: every request needs a signed-in user unless it is the page or one of the few public paths. */
@SpringBootTest
@AutoConfigureMockMvc
class AuthFilterTests {

    @Autowired MockMvc mvc;

    @Test
    void everythingButThePageAndThePublicPathsNeedsASignedInUser() throws Exception {
        // Refused before anything else looks at the request, even where nothing would answer.
        mvc.perform(get("/api/no-such-thing")).andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.detail").value("Please sign in"))
                .andExpect(jsonPath("$.instance").value("/api/no-such-thing"));
        mvc.perform(get("/api/no-such-thing").with(AsAdmin.signedInAs("u-alex"))).andExpect(status().isNotFound());
        mvc.perform(get("/api/widgets")).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
        mvc.perform(post("/not-the-api").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());

        // Open to everyone.
        mvc.perform(get("/api/settings")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/api/session")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Please sign in"));
        mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"userId\":\"u-alex\"}"))
                .andExpect(status().isOk());
        // The page and its files: whatever the answer, it is not "sign in first".
        mvc.perform(get("/")).andExpect(status().is(not(401)));
        mvc.perform(get("/assets/no-such-file.js")).andExpect(status().is(not(401)));
    }

    @Test
    void managingWidgetsNeedsAnAdmin() throws Exception {
        mvc.perform(get("/api/widgets").with(AsAdmin.signedInAs("u-alex"))).andExpect(status().isOk());
        for (var request : new org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder[] {
                get("/api/widgets").param("all", "true"),
                get("/api/widget-editor/options"),
                get("/api/widget-builder/sources"),
                put("/api/widgets/top-customers/enabled").contentType(MediaType.APPLICATION_JSON).content("{}"),
                put("/api/chat/suggestions").contentType(MediaType.APPLICATION_JSON).content("{}"),
                put("/api/chat/vocabulary").contentType(MediaType.APPLICATION_JSON).content("{}")}) {
            mvc.perform(request.with(AsAdmin.signedInAs("u-alex"))).andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.detail").value(containsString("Only admins")));
        }
        mvc.perform(get("/api/widgets").param("all", "true").with(AsAdmin.signedInAs("u-admin")))
                .andExpect(status().isOk());
    }
}
