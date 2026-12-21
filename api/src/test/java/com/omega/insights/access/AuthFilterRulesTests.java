package com.omega.insights.access;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Which paths AuthFilter leaves open, and which it treats as managing widgets. */
class AuthFilterRulesTests {

    @Test
    void onlyThePageAndAFewPathsArePublic() {
        assertThat(AuthFilter.isPublic("GET", "/")).isTrue();
        assertThat(AuthFilter.isPublic("GET", "/index.html")).isTrue();
        assertThat(AuthFilter.isPublic("GET", "/assets/index-abc123.js")).isTrue();
        assertThat(AuthFilter.isPublic("HEAD", "/favicon.svg")).isTrue();
        assertThat(AuthFilter.isPublic("GET", "/api/settings")).isTrue();
        assertThat(AuthFilter.isPublic("POST", "/api/session")).isTrue();
        assertThat(AuthFilter.isPublic("DELETE", "/api/session")).isTrue();
        assertThat(AuthFilter.isPublic("GET", "/actuator/health")).isTrue();
        assertThat(AuthFilter.isPublic("GET", "/actuator/health/liveness")).isTrue();
        assertThat(AuthFilter.isPublic("POST", "/h2-console/login.do")).isTrue();

        assertThat(AuthFilter.isPublic("GET", "/api")).isFalse();
        assertThat(AuthFilter.isPublic("GET", "/api/widgets")).isFalse();
        assertThat(AuthFilter.isPublic("GET", "/api/settingsx")).isFalse();
        assertThat(AuthFilter.isPublic("GET", "/api/session/x")).isFalse();
        assertThat(AuthFilter.isPublic("GET", "/actuator/env")).isFalse();
        assertThat(AuthFilter.isPublic("GET", "/actuator")).isFalse();
        assertThat(AuthFilter.isPublic("POST", "/anything")).isFalse();
        assertThat(AuthFilter.isPublic("PUT", "/index.html")).isFalse();
    }

    @Test
    void knowsTheRequestsThatManageWidgets() {
        assertThat(AuthFilter.isAdminRequest("GET", "/api/widget-builder/sources", null)).isTrue();
        assertThat(AuthFilter.isAdminRequest("POST", "/api/widget-editor/preview", null)).isTrue();
        assertThat(AuthFilter.isAdminRequest("PUT", "/api/widgets/top-customers/enabled", null)).isTrue();
        assertThat(AuthFilter.isAdminRequest("PUT", "/api/chat/suggestions", null)).isTrue();
        assertThat(AuthFilter.isAdminRequest("PUT", "/api/chat/vocabulary", null)).isTrue();
        assertThat(AuthFilter.isAdminRequest("GET", "/api/widgets", "true")).isTrue();

        assertThat(AuthFilter.isAdminRequest("GET", "/api/widgets", null)).isFalse();
        assertThat(AuthFilter.isAdminRequest("GET", "/api/widgets/top-customers/data", null)).isFalse();
        assertThat(AuthFilter.isAdminRequest("GET", "/api/chat/suggestions", null)).isFalse();
        assertThat(AuthFilter.isAdminRequest("GET", "/api/chat/vocabulary", null)).isFalse();
        assertThat(AuthFilter.isAdminRequest("POST", "/api/chat", null)).isFalse();
    }
}
