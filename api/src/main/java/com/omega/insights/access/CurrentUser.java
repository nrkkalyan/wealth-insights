package com.omega.insights.access;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

/**
 * The signed-in user of the current request, kept in the server session by the login (POST /api/session).
 *
 * <p>Signing in asks only for a user id for now. When SSO arrives, it is what puts the user id into the session; the
 * rest of the application only ever asks this class who is calling.
 */
@Component
public class CurrentUser {

    /** The session attribute holding the signed-in user's id. */
    public static final String SESSION_ATTRIBUTE = "omega.userId";

    private final JdbcTemplate jdbc;

    public CurrentUser(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** The signed-in user's id, or null when nobody is signed in (or the user no longer exists). */
    public String id() {
        HttpSession session = session(false);
        Object id = session == null ? null : session.getAttribute(SESSION_ATTRIBUTE);
        return id instanceof String s && exists(s) ? s : null;
    }

    /** The signed-in user's id; 401 when nobody is signed in. */
    public String require() {
        String id = id();
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in");
        return id;
    }

    /** 403 unless the signed-in user is this user: people only see and change their own dashboard. */
    public void requireSelf(String userId) {
        if (!require().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only open your own dashboard");
        }
    }

    public boolean exists(String userId) {
        Integer n = jdbc.queryForObject("SELECT COUNT(*) FROM app_user WHERE id = ?", Integer.class, userId);
        return n != null && n > 0;
    }

    /** Signs the user in: a fresh session id (so an old one cannot be reused), holding the user's id. */
    void signIn(String userId) {
        ServletRequestAttributes attrs = attributes();
        HttpSession old = attrs.getRequest().getSession(false);
        if (old != null) old.invalidate();
        attrs.getRequest().getSession(true).setAttribute(SESSION_ATTRIBUTE, userId);
    }

    void signOut() {
        HttpSession session = session(false);
        if (session != null) session.invalidate();
    }

    private static HttpSession session(boolean create) {
        ServletRequestAttributes attrs = attributes();
        return attrs == null ? null : attrs.getRequest().getSession(create);
    }

    private static ServletRequestAttributes attributes() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a ? a : null;
    }
}
