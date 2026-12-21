package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.omega.insights.widget.StoredQueries;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The SQL stored in the database runs as a read-only login of its own (omega.queries.username), here an H2 user that
 * may only read: widgets, details and record views work, and a statement that writes is refused by the database.
 */
@SpringBootTest(properties = {
        "omega.test.database=omega_stored_queries_test",
        // H2 lets only admins pass settings (MODE=..., DB_CLOSE_DELAY) when connecting; the database has them already.
        "omega.queries.url=jdbc:h2:mem:omega_stored_queries_test",
        "omega.queries.username=omega_reader",
        "omega.queries.password=reader-password"})
@AutoConfigureMockMvc
class StoredQueriesTests {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired StoredQueries queries;

    /** The read-only user; the stored-query pool connects on first use, so after this. */
    @BeforeEach
    void readOnlyUser() {
        jdbc.execute("CREATE USER IF NOT EXISTS omega_reader PASSWORD 'reader-password'");
        jdbc.execute("GRANT SELECT ON SCHEMA PUBLIC TO omega_reader");
    }

    @Test
    void storedQueriesReadAsTheReadOnlyLogin() throws Exception {
        assertThat(queries.ownLogin()).isTrue();
        String user = queries.inRollback(() ->
                queries.jdbc().queryForObject("SELECT CURRENT_USER", Map.of(), String.class));
        assertThat(user).isEqualToIgnoringCase("omega_reader");

        mvc.perform(get("/api/widgets/customer-count/data").with(AsAdmin.signedInAs("u-alex")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.value").isNumber());
        mvc.perform(get("/api/widgets/top-customers/details").with(AsAdmin.signedInAs("u-alex")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.rows.length()").isNumber());
        mvc.perform(get("/api/records/customer/CUS-0001").with(AsAdmin.signedInAs("u-alex")))
                .andExpect(status().isOk());
    }

    @Test
    void storedQueriesCannotWrite() {
        int before = jdbc.queryForObject("SELECT COUNT(*) FROM oi_customer", Integer.class);
        assertThatThrownBy(() -> queries.inRollback(() ->
                queries.jdbc().update("DELETE FROM oi_customer", Map.of())))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> queries.inRollback(() ->
                queries.jdbc().update("CREATE TABLE oi_sneaky (id INT)", Map.of())))
                .isInstanceOf(DataAccessException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM oi_customer", Integer.class)).isEqualTo(before);
    }

    @Test
    void theSqlServerEnvironmentsNeedTheReadOnlyLogin() {
        assertThatThrownBy(() -> new StoredQueries(null, "jdbc:sqlserver://dbhost;databaseName=x", "", "", "", true))
                .hasMessageContaining("OMEGA_QUERY_DB_USERNAME");
    }
}
