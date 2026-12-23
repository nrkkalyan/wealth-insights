package com.omega.insights.setting;

import java.util.Arrays;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.context.EnvironmentAware;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Stops the application at once, with a plain reason, when no profile names a database: application.yml leaves
 * spring.datasource.url to the local profile or to OMEGA_DB_URL (the mssql profile). Without
 * this, a start with only a profile that has no database (such as ninaa) fails later with an unclear error, and
 * without the url line at all Spring Boot would quietly use an empty in-memory database.
 */
@Component
public class DatabaseConfiguredCheck implements BeanFactoryPostProcessor, EnvironmentAware {

    private Environment environment;

    @Override
    public void setEnvironment(Environment environment) {
        this.environment = environment;
    }

    @Override
    public void postProcessBeanFactory(ConfigurableListableBeanFactory beanFactory) {
        try {
            environment.getRequiredProperty("spring.datasource.url");
        } catch (RuntimeException e) {
            throw new IllegalStateException("No database is configured for the profiles "
                    + Arrays.toString(environment.getActiveProfiles())
                    + ": add one that has a database (local or mssql; e.g. mssql,ninaa); with mssql, set OMEGA_DB_URL. ("
                    + e.getMessage() + ")");
        }
    }
}
