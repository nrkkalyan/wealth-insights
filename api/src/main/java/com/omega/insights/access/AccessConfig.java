package com.omega.insights.access;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Access settings: how users sign in ({@link AuthProperties}, omega.auth). Who may call what is checked for every
 * request by {@link AuthFilter}.
 */
@Configuration
@EnableConfigurationProperties(AuthProperties.class)
public class AccessConfig {
}
