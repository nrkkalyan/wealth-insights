package com.omega.insights.setting;

import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import javax.sql.DataSource;
import liquibase.integration.spring.SpringLiquibase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Drops everything in the local H2 database just before Liquibase runs, when omega.db.recreate is true ("run.bat
 * fresh" or OMEGA_DB_RECREATE=true), so Liquibase builds it again from the changelog. Liquibase's own drop-first
 * does not work on H2 in its MSSQLServer mode, hence H2's DROP ALL OBJECTS. Only on H2: on any other database the
 * application refuses to start rather than drop it.
 */
@Component
public class LocalDatabaseRecreate implements BeanPostProcessor {

    private static final Logger log = LoggerFactory.getLogger(LocalDatabaseRecreate.class);

    private final boolean recreate;

    public LocalDatabaseRecreate(Environment environment) {
        this.recreate = environment.getProperty("omega.db.recreate", Boolean.class, false);
    }

    @Override
    public Object postProcessBeforeInitialization(Object bean, String beanName) throws BeansException {
        if (recreate && bean instanceof SpringLiquibase liquibase) {
            drop(liquibase.getDataSource());
        }
        return bean;
    }

    private static void drop(DataSource dataSource) {
        try (Connection connection = dataSource.getConnection(); Statement statement = connection.createStatement()) {
            String url = connection.getMetaData().getURL();
            if (!url.startsWith("jdbc:h2:")) {
                throw new IllegalStateException("omega.db.recreate (OMEGA_DB_RECREATE) is only for the local H2 database,"
                        + " not for " + connection.getMetaData().getDatabaseProductName() + ": unset it.");
            }
            log.warn("omega.db.recreate is set: dropping everything in {} and building it again", url);
            statement.execute("DROP ALL OBJECTS");
        } catch (SQLException e) {
            throw new IllegalStateException("Could not drop the local database: " + e.getMessage(), e);
        }
    }
}
