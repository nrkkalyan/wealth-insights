package com.omega.insights;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

/** With omega.db.recreate ("run.bat fresh"), what was in the database before the start is gone and the changelog ran. */
@SpringBootTest(properties = {"omega.test.database=omega_recreate_test", "omega.db.recreate=true"})
class LocalDatabaseRecreateTests {

    static {
        // The same in-memory database the context opens (DB_CLOSE_DELAY=-1 keeps it), with a table of its own in it.
        try (Connection c = DriverManager.getConnection("jdbc:h2:mem:omega_recreate_test;DB_CLOSE_DELAY=-1;"
                + "MODE=MSSQLServer;DATABASE_TO_UPPER=FALSE;CASE_INSENSITIVE_IDENTIFIERS=TRUE", "sa", "")) {
            c.createStatement().execute("CREATE TABLE zz_left_over (id INT)");
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    @Autowired JdbcTemplate jdbc;

    @Test
    void dropsEverythingAndBuildsItAgain() {
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'zz_left_over'", Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ui_widget", Integer.class)).isPositive();
    }
}
