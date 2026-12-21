package com.omega.insights.setting;

import com.omega.insights.access.AuthProperties;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SettingController {

    private final JdbcTemplate jdbc;
    private final boolean widgetAdminEnabled;
    private final AuthProperties auth;

    public SettingController(JdbcTemplate jdbc,
                             @Value("${omega.widgets.admin-enabled:false}") boolean widgetAdminEnabled,
                             AuthProperties auth) {
        this.jdbc = jdbc;
        this.widgetAdminEnabled = widgetAdminEnabled;
        this.auth = auth;
    }

    /**
     * The public application settings (app_setting rows with public_value = 1), as key → value,
     * plus what comes from the environment's configuration rather than the database: widgets.admin-enabled, and how
     * users sign in (auth.mode: login or token; auth.logout-url: where Sign out goes in token mode, if anywhere).
     */
    @GetMapping("/api/settings")
    public Map<String, String> settings() {
        Map<String, String> settings = new LinkedHashMap<>();
        jdbc.query("SELECT setting_key, setting_value FROM app_setting WHERE public_value = 1 ORDER BY setting_key",
                rs -> { settings.put(rs.getString(1), rs.getString(2)); });
        settings.put("widgets.admin-enabled", Boolean.toString(widgetAdminEnabled));
        settings.put("auth.mode", auth.tokenMode() ? "token" : "login");
        if (auth.tokenMode() && auth.logoutUrl() != null && !auth.logoutUrl().isBlank()) {
            settings.put("auth.logout-url", auth.logoutUrl().strip());
        }
        return settings;
    }
}
