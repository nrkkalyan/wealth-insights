package com.omega.insights;

import static com.omega.insights.AsAdmin.signedInAs;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.omega.insights.access.CurrentUser;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

/** Signing in with a user id, signing out, and what needs a signed-in user. */
@SpringBootTest
@AutoConfigureMockMvc
class SessionTests {

    @Autowired
    MockMvc mvc;

    private org.springframework.test.web.servlet.ResultActions signIn(MockHttpSession session, String body)
            throws Exception {
        return mvc.perform(post("/api/session").session(session).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void signsInWithAUserIdAndOut() throws Exception {
        MockHttpSession session = new MockHttpSession();
        mvc.perform(get("/api/session").session(session)).andExpect(status().isUnauthorized());

        MockHttpSession signedIn = (MockHttpSession) signIn(session, "{\"userId\":\" u-sam \"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("u-sam"))
                .andExpect(jsonPath("$.name").value("Sam Patel"))
                .andExpect(jsonPath("$.canManageWidgets").value(false))
                .andReturn().getRequest().getSession(false);
        // A new session on sign-in: the one from before cannot be reused.
        assertThat(session.isInvalid()).isTrue();
        assertThat(signedIn).isNotNull();
        assertThat(signedIn.getAttribute(CurrentUser.SESSION_ATTRIBUTE)).isEqualTo("u-sam");

        mvc.perform(get("/api/session").session(signedIn)).andExpect(jsonPath("$.id").value("u-sam"));
        mvc.perform(get("/api/users/u-sam/dashboard").session(signedIn)).andExpect(status().isOk());

        mvc.perform(delete("/api/session").session(signedIn)).andExpect(status().isNoContent());
        assertThat(signedIn.isInvalid()).isTrue();
    }

    @Test
    void refusesUnknownUserIds() throws Exception {
        signIn(new MockHttpSession(), "{\"userId\":\"u-nobody\"}").andExpect(status().isUnauthorized());
        signIn(new MockHttpSession(), "{\"userId\":\"\"}").andExpect(status().isBadRequest());
    }

    @Test
    void theApiNeedsASignedInUserExceptToSignIn() throws Exception {
        mvc.perform(get("/api/settings")).andExpect(status().isOk());
        for (String url : new String[] {"/api/widgets", "/api/widgets/customer-count/data", "/api/widget-entities",
                "/api/users/u-sam/dashboard", "/api/records/customer/CUS-0001", "/api/widget-builder/options"}) {
            mvc.perform(get(url)).andExpect(status().isUnauthorized());
        }
        // A session naming a user who no longer exists counts as nobody.
        mvc.perform(get("/api/widgets").with(signedInAs("u-gone"))).andExpect(status().isUnauthorized());
        // The page itself is public: it shows the login page.
        mvc.perform(get("/")).andExpect(status().isOk());
    }

    @Test
    void usersOnlyOpenTheirOwnDashboard() throws Exception {
        mvc.perform(get("/api/users/u-jordan/dashboard").with(signedInAs("u-sam"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/users/u-jordan/dashboard").with(signedInAs(AsAdmin.ADMIN)))
                .andExpect(status().isForbidden());
    }
}
