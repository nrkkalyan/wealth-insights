package com.omega.insights;

import static com.omega.insights.AsAdmin.signedInAs;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Only admins manage widgets: business users get 403. */
@SpringBootTest
@AutoConfigureMockMvc
class AccessRoleTests {

    private static final String BUSINESS = "u-alex";

    @Autowired
    MockMvc mvc;

    @Test
    void theSignedInUserCarriesTheirAccessRole() throws Exception {
        mvc.perform(get("/api/session").with(signedInAs(AsAdmin.ADMIN)))
                .andExpect(jsonPath("$.accessRole").value("admin"))
                .andExpect(jsonPath("$.accessRoleLabel").value("Admin"))
                .andExpect(jsonPath("$.canManageWidgets").value(true));
        mvc.perform(get("/api/session").with(signedInAs(BUSINESS)))
                .andExpect(jsonPath("$.accessRole").value("business"))
                .andExpect(jsonPath("$.accessRoleLabel").value("Business user"))
                .andExpect(jsonPath("$.canManageWidgets").value(false));
    }

    @Test
    void businessUsersCannotManageWidgets() throws Exception {
        for (MockHttpServletRequestBuilder request : new MockHttpServletRequestBuilder[] {
                get("/api/widget-builder/options"),
                get("/api/widget-editor/widgets/top-customers"),
                get("/api/widgets").param("all", "true"),
                // Refused before the body is even read: an invalid body is still a 403, not a 400.
                put("/api/widget-editor/widgets/top-customers").contentType(MediaType.APPLICATION_JSON).content("{}"),
                post("/api/widget-builder/widgets").contentType(MediaType.APPLICATION_JSON).content("{}"),
                put("/api/widgets/price-movers/enabled").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":false}")}) {
            mvc.perform(request.with(signedInAs(BUSINESS))).andExpect(status().isForbidden());
        }
        mvc.perform(get("/api/widget-builder/options").with(signedInAs(BUSINESS)))
                .andExpect(jsonPath("$.detail").value(containsString("Only admins")));
    }

    @Test
    void businessUsersStillUseTheirDashboards() throws Exception {
        mvc.perform(get("/api/widgets").with(signedInAs(BUSINESS))).andExpect(status().isOk());
        mvc.perform(get("/api/widgets/customer-count/data").with(signedInAs(BUSINESS))).andExpect(status().isOk());
        mvc.perform(get("/api/users/u-alex/dashboard").with(signedInAs(BUSINESS))).andExpect(status().isOk());
    }

    @Test
    void adminsManageWidgets() throws Exception {
        mvc.perform(get("/api/widget-builder/options").with(signedInAs(AsAdmin.ADMIN))).andExpect(status().isOk());
        mvc.perform(get("/api/widget-editor/widgets/top-customers").with(signedInAs(AsAdmin.ADMIN)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/widgets").param("all", "true").with(signedInAs(AsAdmin.ADMIN)))
                .andExpect(status().isOk());
    }
}
