package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;

import com.omega.insights.widget.StoredQueries;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

/** Without a login of their own, stored queries run as the application's login, and what they change is rolled back. */
@SpringBootTest
class StoredQueriesRollbackTests {

    @Autowired JdbcTemplate jdbc;
    @Autowired StoredQueries queries;

    @Test
    void whatAStoredQueryChangesIsRolledBack() {
        assertThat(queries.ownLogin()).isFalse();
        String name = jdbc.queryForObject("SELECT setting_value FROM app_setting WHERE setting_key = 'app.name'",
                String.class);
        String inside = queries.inRollback(() -> {
            queries.jdbc().update("UPDATE app_setting SET setting_value = 'changed' WHERE setting_key = 'app.name'",
                    Map.of());
            return queries.jdbc().queryForObject(
                    "SELECT setting_value FROM app_setting WHERE setting_key = 'app.name'", Map.of(), String.class);
        });
        assertThat(inside).isEqualTo("changed");
        assertThat(jdbc.queryForObject("SELECT setting_value FROM app_setting WHERE setting_key = 'app.name'",
                String.class)).isEqualTo(name);
    }
}
