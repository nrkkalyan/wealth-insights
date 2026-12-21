package com.omega.insights.widget;

import com.zaxxer.hikari.HikariDataSource;
import java.util.function.Supplier;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Runs the SQL stored in the database (widget and detail queries, record views, the editor's and the builder's
 * previews), which admins can edit. Such SQL must only read, and two things make sure it does:
 * <ol>
 *   <li>it runs as its own login when omega.queries.username is set: one with read rights only (on SQL Server
 *       db_datareader), so a statement that would change data or tables is refused by the database itself. The SQL
 *       Server environments require it (omega.queries.read-only-login-required);
 *   <li>it always runs in a transaction of its own that is rolled back, whatever login it runs as, so what a
 *       statement changed is undone (except what the SQL itself commits, which only the read-only login prevents).
 * </ol>
 * Everything else (the catalog, dashboards, users) runs as the application's login, as before.
 */
@Component
public class StoredQueries implements DisposableBean {

    private static final Logger log = LoggerFactory.getLogger(StoredQueries.class);

    private final DataSource dataSource;
    private final HikariDataSource ownPool;
    private final NamedParameterJdbcTemplate jdbc;
    private final TransactionTemplate rolledBack;

    public StoredQueries(DataSource applicationDataSource,
                         @Value("${omega.queries.url:${spring.datasource.url}}") String url,
                         @Value("${spring.datasource.driver-class-name:}") String driver,
                         @Value("${omega.queries.username:}") String username,
                         @Value("${omega.queries.password:}") String password,
                         @Value("${omega.queries.read-only-login-required:false}") boolean required) {
        if (username.isBlank()) {
            if (required) {
                throw new IllegalStateException("Stored widget and record queries need a read-only database login "
                        + "here: set OMEGA_QUERY_DB_USERNAME and OMEGA_QUERY_DB_PASSWORD (a login with db_datareader "
                        + "only; see the README)");
            }
            if (!url.startsWith("jdbc:h2:")) {
                log.warn("Stored widget and record queries run as the application's database login, which may write. "
                        + "Set OMEGA_QUERY_DB_USERNAME and OMEGA_QUERY_DB_PASSWORD to a read-only login.");
            }
            this.ownPool = null;
            this.dataSource = applicationDataSource;
        } else {
            // Not a Spring bean: a second DataSource bean would switch off Spring Boot's own. Connects on first use.
            HikariDataSource pool = new HikariDataSource();
            pool.setPoolName("omega-queries");
            pool.setJdbcUrl(url);
            if (!driver.isBlank()) pool.setDriverClassName(driver);
            pool.setUsername(username);
            pool.setPassword(password);
            pool.setMaximumPoolSize(5);
            pool.setReadOnly(true);
            this.ownPool = pool;
            this.dataSource = pool;
            log.info("Stored widget and record queries run as the login {}", username);
        }
        this.jdbc = new NamedParameterJdbcTemplate(dataSource);
        this.rolledBack = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        // A transaction of its own, also inside one of the application's: it is rolled back on its own.
        this.rolledBack.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.rolledBack.setReadOnly(true);
    }

    /** The connection for stored queries; use it inside {@link #inRollback}. */
    public NamedParameterJdbcTemplate jdbc() {
        return jdbc;
    }

    /** As {@link #jdbc()}, returning at most this many rows and giving up after this many seconds. */
    public NamedParameterJdbcTemplate capped(int maxRows, int seconds) {
        JdbcTemplate limited = new JdbcTemplate(dataSource);
        limited.setMaxRows(maxRows);
        limited.setQueryTimeout(seconds);
        return new NamedParameterJdbcTemplate(limited);
    }

    /** Runs the work in a transaction of the stored-query connection that is always rolled back. */
    public <T> T inRollback(Supplier<T> work) {
        return rolledBack.execute(status -> {
            status.setRollbackOnly();
            return work.get();
        });
    }

    /** Whether stored queries have a login of their own (meant to be read-only). */
    public boolean ownLogin() {
        return ownPool != null;
    }

    @Override
    public void destroy() {
        if (ownPool != null) ownPool.close();
    }
}
