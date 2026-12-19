package com.omega.insights.access;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Who may manage widgets: switch them on and off, make them in the widget builder, change them in the widget editor.
 * Two things must hold: the environment allows it (omega.widgets.admin-enabled, off in prod), and the signed-in
 * user's access role has manage_widgets.
 */
@Component
public class WidgetAdminAccess {

    private final JdbcTemplate jdbc;
    private final CurrentUser currentUser;
    private final boolean adminEnabled;

    public WidgetAdminAccess(JdbcTemplate jdbc, CurrentUser currentUser,
                             @Value("${omega.widgets.admin-enabled:false}") boolean adminEnabled) {
        this.jdbc = jdbc;
        this.currentUser = currentUser;
        this.adminEnabled = adminEnabled;
    }

    /** Whether widget admin is on in this environment at all. */
    public boolean enabledHere() {
        return adminEnabled;
    }

    /** Whether this user's access role lets them manage widgets (regardless of the environment). */
    public boolean roleManagesWidgets(String userId) {
        if (userId == null || userId.isBlank()) return false;
        return Boolean.TRUE.equals(jdbc.query("""
                SELECT r.manage_widgets FROM app_user u JOIN app_access_role r ON r.code = u.access_role WHERE u.id = ?
                """, rs -> rs.next() ? rs.getBoolean(1) : Boolean.FALSE, userId));
    }

    /** Throws 401 when nobody is signed in, 403 unless the signed-in user may manage widgets here. */
    public void require() {
        String userId = currentUser.require();
        if (!adminEnabled) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Widget admin is off here (omega.widgets.admin-enabled=false)");
        }
        if (!roleManagesWidgets(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only admins may manage widgets");
        }
    }
}
