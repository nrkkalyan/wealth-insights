package com.omega.insights.access;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Who may call what, checked before a request is read, in this order:
 * <ol>
 *   <li>every API call needs a signed-in user (401), except signing in and the public settings the login page shows;
 *   <li>builder, editor and switch requests need an admin, where widget admin is on (403).
 * </ol>
 * The page itself (index.html, scripts) is public: it shows the login page until the user signs in.
 */
@Configuration
public class AccessConfig implements WebMvcConfigurer {

    private final CurrentUser currentUser;
    private final WidgetAdminAccess widgetAdmin;

    public AccessConfig(CurrentUser currentUser, WidgetAdminAccess widgetAdmin) {
        this.currentUser = currentUser;
        this.widgetAdmin = widgetAdmin;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(check(currentUser::require))
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/session", "/api/settings");
        registry.addInterceptor(check(widgetAdmin::require))
                .addPathPatterns("/api/widget-builder/**", "/api/widget-editor/**", "/api/widgets/*/enabled");
    }

    private static HandlerInterceptor check(Runnable check) {
        return new HandlerInterceptor() {
            @Override
            public boolean preHandle(jakarta.servlet.http.HttpServletRequest request,
                                     jakarta.servlet.http.HttpServletResponse response, Object handler) {
                check.run();
                return true;
            }
        };
    }
}
