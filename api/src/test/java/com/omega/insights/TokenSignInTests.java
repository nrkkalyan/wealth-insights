package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.omega.insights.access.CurrentUser;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Sign-in by the single sign-on's token: the ninaa profile, as application-ninaa.yml sets it up, here with an HS256
 * secret. The user comes from Iv-User, the access role from Iv-Groups.
 */
@SpringBootTest(properties = {
        "omega.test.database=omega_token_test",
        "OMEGA_JWT_SECRET=" + TokenSignInTests.SECRET,
        "OMEGA_JWT_ISSUER=" + TokenSignInTests.ISSUER,
        "OMEGA_LOGOUT_URL=https://sso.example.test/logout"})
@ActiveProfiles({"local", "ninaa"})
@AutoConfigureMockMvc
class TokenSignInTests {

    static final String SECRET = "a-test-secret-of-at-least-32-bytes-0123456789";
    static final String ISSUER = "https://sso.example.test";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    @Test
    void withoutAValidTokenNobodyIsSignedIn() throws Exception {
        mvc.perform(get("/api/settings"))
                .andExpect(jsonPath("$['auth.mode']").value("token"))
                .andExpect(jsonPath("$['auth.logout-url']").value("https://sso.example.test/logout"));
        mvc.perform(get("/api/session")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(containsString("single sign-on")));
        mvc.perform(get("/api/widgets")).andExpect(status().isUnauthorized());
        // A session from the login page counts for nothing here.
        mvc.perform(get("/api/session").sessionAttr(CurrentUser.SESSION_ATTRIBUTE, "u-admin"))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/api/session").header("Authorization", "Bearer " + token(claims("u-ninaa-refused",
                List.of("omega_insights_user")), SECRET.replace('a', 'b'), ISSUER, 300)))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/session").header("Authorization", "Bearer " + token(claims("u-ninaa-refused",
                List.of("omega_insights_user")), SECRET, ISSUER, -300)))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/session").header("Authorization", "Bearer " + token(claims("u-ninaa-refused",
                List.of("omega_insights_user")), SECRET, "https://someone-else.test", 300)))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/session").header("Authorization", "Bearer not-a-token"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/session").header("Authorization", "Bearer " + token(
                        Map.of("Iv-Groups", List.of("omega_insights_user")), SECRET, ISSUER, 300)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(containsString("Iv-User")));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM app_user WHERE id = 'u-ninaa-refused'", Integer.class))
                .isZero();
    }

    @Test
    void withoutAnOmegaGroupThereIsNoAccess() throws Exception {
        String token = token(claims("u-ninaa-outsider", List.of("some_other_app_user")), SECRET, ISSUER, 300);
        mvc.perform(get("/api/session").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.detail").value(containsString("omega_insights_user")));
        mvc.perform(get("/api/widgets").header("Authorization", "Bearer " + token)).andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM app_user WHERE id = 'u-ninaa-outsider'", Integer.class))
                .isZero();
    }

    @Test
    void aUserIsAddedOnTheirFirstVisitAsABusinessUser() throws Exception {
        String token = "Bearer " + token(claims("u-ninaa-user", List.of("staff", "omega_insights_user")),
                SECRET, ISSUER, 300);
        mvc.perform(get("/api/session").header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("u-ninaa-user"))
                .andExpect(jsonPath("$.accessRole").value("business"))
                .andExpect(jsonPath("$.initials").value("UN"))
                .andExpect(jsonPath("$.canManageWidgets").value(false));
        mvc.perform(get("/api/users/u-ninaa-user/dashboard").header("Authorization", token))
                .andExpect(status().isOk());
        mvc.perform(get("/api/users/u-admin/dashboard").header("Authorization", token))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/widget-editor/options").header("Authorization", token))
                .andExpect(status().isForbidden());
        // Signing in with a user id is off.
        mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"userId\":\"u-admin\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void anAdminGroupMakesAnAdminInEveryHeaderAndSpelling() throws Exception {
        // The groups as one string, the claims spelt as some proxies do; admin wins over user.
        String token = token(Map.of("iv_user", "u-ninaa-admin",
                "IV_GROUPS", "\"omega_insights_user\", \"omega_insights_admin\""), SECRET, ISSUER, 300);
        for (String header : List.of("Authorization", "JWT", "OmegaToken")) {
            mvc.perform(get("/api/session").header(header, header.equals("Authorization") ? "Bearer " + token : token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("u-ninaa-admin"))
                    .andExpect(jsonPath("$.accessRole").value("admin"))
                    .andExpect(jsonPath("$.canManageWidgets").value(true));
        }
        mvc.perform(get("/api/widget-editor/options").header("JWT", token)).andExpect(status().isOk());

        // The groups count on every request: without the admin group, the same user is a business user again.
        String later = token(claims("u-ninaa-admin", List.of("omega_insights_user")), SECRET, ISSUER, 300);
        mvc.perform(get("/api/session").header("OmegaToken", later))
                .andExpect(jsonPath("$.accessRole").value("business"));
        mvc.perform(get("/api/widget-editor/options").header("OmegaToken", later)).andExpect(status().isForbidden());
        assertThat(jdbc.queryForObject("SELECT access_role FROM app_user WHERE id = 'u-ninaa-admin'", String.class))
                .isEqualTo("business");
    }

    private static Map<String, Object> claims(String user, List<String> groups) {
        return Map.of("Iv-User", user, "Iv-Groups", groups);
    }

    /** A signed HS256 token with these claims, expiring in this many seconds (negative: already expired). */
    static String token(Map<String, Object> claims, String secret, String issuer, long expiresIn) throws Exception {
        JWTClaimsSet.Builder builder = new JWTClaimsSet.Builder().issuer(issuer)
                .expirationTime(Date.from(Instant.now().plusSeconds(expiresIn)));
        claims.forEach(builder::claim);
        SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), builder.build());
        jwt.sign(new MACSigner(secret.getBytes(StandardCharsets.UTF_8)));
        return jwt.serialize();
    }
}
