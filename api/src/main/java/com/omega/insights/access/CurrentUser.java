package com.omega.insights.access;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

/**
 * The signed-in user of the current request. The rest of the application only ever asks this class who is calling;
 * how they signed in depends on omega.auth.mode ({@link AuthProperties}):
 * <ul>
 *   <li>login: the login page (POST /api/session) keeps the user id in the server session;
 *   <li>token: the request's sign-in token says who it is ({@link TokenSignIn}); the session plays no part.
 * </ul>
 */
@Component
public class CurrentUser {

    /** The session attribute holding the signed-in user's id. */
    public static final String SESSION_ATTRIBUTE = "omega.userId";
    private static final String REQUEST_ATTRIBUTE = CurrentUser.class.getName() + ".userId";

    private final JdbcTemplate jdbc;
    private final TokenSignIn token;

    public CurrentUser(JdbcTemplate jdbc, TokenSignIn token) {
        this.jdbc = jdbc;
        this.token = token;
    }

    /** Whether users sign in with a token here, rather than on the login page. */
    public boolean tokenSignIn() {
        return token.enabled();
    }

    /** The signed-in user's id, or null when nobody is signed in (or the user no longer exists). */
    public String id() {
        if (token.enabled()) {
            try {
                return require();
            } catch (ResponseStatusException e) {
                return null;
            }
        }
        HttpSession session = session(false);
        Object id = session == null ? null : session.getAttribute(SESSION_ATTRIBUTE);
        return id instanceof String s && exists(s) ? s : null;
    }

    /** The signed-in user's id; 401 when nobody is signed in (403 for a sign-in token that gives no access). */
    public String require() {
        if (token.enabled()) {
            ServletRequestAttributes attrs = attributes();
            if (attrs == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in");
            return token.require(attrs.getRequest());
        }
        // Asked by AuthFilter and again by controllers: the session's user is looked up once a request.
        ServletRequestAttributes attrs = attributes();
        if (attrs != null && attrs.getRequest().getAttribute(REQUEST_ATTRIBUTE) instanceof String known) return known;
        String id = id();
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in");
        if (attrs != null) attrs.getRequest().setAttribute(REQUEST_ATTRIBUTE, id);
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
        attrs.getRequest().removeAttribute(REQUEST_ATTRIBUTE);
    }

    void signOut() {
        HttpSession session = session(false);
        if (session != null) session.invalidate();
        ServletRequestAttributes attrs = attributes();
        if (attrs != null) attrs.getRequest().removeAttribute(REQUEST_ATTRIBUTE);
    }

    private static HttpSession session(boolean create) {
        ServletRequestAttributes attrs = attributes();
        return attrs == null ? null : attrs.getRequest().getSession(create);
    }

    private static ServletRequestAttributes attributes() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a ? a : null;
    }
}
