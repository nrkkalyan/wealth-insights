package com.omega.insights;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.omega.insights.access.CurrentUser;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.MockMvcBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Import into a test to send every MockMvc request signed in as the demo admin, who may manage widgets.
 * {@link #signedInAs} signs a single request in as someone else.
 */
@TestConfiguration
class AsAdmin {

    static final String ADMIN = "u-admin";

    @Bean
    MockMvcBuilderCustomizer requestsAsAdmin() {
        return builder -> builder.defaultRequest(get("/").sessionAttr(CurrentUser.SESSION_ATTRIBUTE, ADMIN));
    }

    /** Signs the request in as this user, as the login does. */
    static RequestPostProcessor signedInAs(String userId) {
        return request -> {
            request.getSession(true).setAttribute(CurrentUser.SESSION_ATTRIBUTE, userId);
            return request;
        };
    }
}
