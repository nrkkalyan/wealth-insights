package com.omega.insights;

import static com.omega.insights.AsAdmin.signedInAs;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/** A database built as in prod: the common changesets only, no mock data. */
@SpringBootTest(properties = {
        "spring.liquibase.contexts=prod",
        "spring.datasource.url=jdbc:h2:mem:omega-prod-changelog;DB_CLOSE_DELAY=-1"})
@AutoConfigureMockMvc
class ProdChangelogTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    private int count(String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
    }

    @Test
    void loadsNoMockData() {
        for (String table : new String[] {"oi_instrument", "oi_customer", "oi_account", "oi_portfolio", "oi_holding", "oi_aum_monthly",
                "app_user", "app_user_default_widget"}) {
            assertThat(count(table)).as(table).isZero();
        }
        assertThat(jdbc.queryForList("SELECT DISTINCT FILENAME FROM DATABASECHANGELOG", String.class))
                .noneMatch(f -> f.contains("/mock/"))
                .doesNotContain("db/changelog/data/customer.sql", "db/changelog/data/app-user.sql");
    }

    @Test
    void loadsWhatProdNeeds() {
        for (String table : new String[] {"oi_segment", "oi_risk_profile", "oi_account_type", "oi_account_status", "oi_asset_class",
                "oi_strategy", "app_setting", "ui_chat_suggestion", "ui_widget_entity", "ui_widget_visual", "ui_widget", "ui_column_set",
                "ui_widget_source",
                "ui_widget_source_field", "ui_record_view", "app_access_role", "ui_value_format", "ui_kpi_status"}) {
            assertThat(count(table)).as(table).isPositive();
        }
        // Changesets keep the path they were first applied under, wherever the file lives now.
        assertThat(jdbc.queryForObject("SELECT FILENAME FROM DATABASECHANGELOG WHERE ID = 'data-segment'",
                String.class)).isEqualTo("db/changelog/data/segment.sql");
    }

    @Test
    void widgetsRunOnAnEmptyDatabase() throws Exception {
        mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"userId\":\"u-alex\"}"))
                .andExpect(status().isUnauthorized());

        jdbc.update("""
                INSERT INTO app_user (id, name, role, initials, access_role)
                VALUES ('u-prod-check', 'Prod Check', 'Advisor', 'PC', 'business')""");
        try {
            for (String id : jdbc.queryForList("SELECT widget_id FROM ui_widget WHERE enabled", String.class)) {
                mvc.perform(get("/api/widgets/" + id + "/data").with(signedInAs("u-prod-check")))
                        .andExpect(status().isOk());
            }
        } finally {
            jdbc.update("DELETE FROM app_user WHERE id = 'u-prod-check'");
        }
    }
}
