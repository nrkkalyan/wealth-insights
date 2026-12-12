package com.omega.insights.setting;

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

    public SettingController(JdbcTemplate jdbc,
                             @Value("${omega.widgets.admin-enabled:false}") boolean widgetAdminEnabled) {
        this.jdbc = jdbc;
        this.widgetAdminEnabled = widgetAdminEnabled;
    }

    /**
     * The public application settings (app_setting rows with public_value = TRUE), as key → value,
     * plus widgets.admin-enabled, which comes from the environment's configuration rather than the database.
     */
    @GetMapping("/api/settings")
    public Map<String, String> settings() {
        Map<String, String> settings = new LinkedHashMap<>();
        jdbc.query("SELECT setting_key, setting_value FROM app_setting WHERE public_value ORDER BY setting_key",
                rs -> { settings.put(rs.getString(1), rs.getString(2)); });
        settings.put("widgets.admin-enabled", Boolean.toString(widgetAdminEnabled));
        return settings;
    }
}
