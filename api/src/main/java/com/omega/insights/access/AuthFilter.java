package com.omega.insights.access;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

/**
 * Who may call what, checked for every request before anything else in the application sees it. Closed by default:
 * a request needs a signed-in user unless it is one of these:
 * <ul>
 *   <li>the page itself: GET of anything outside /api and /actuator (index.html, scripts, styles). It holds no data,
 *       and shows the login page (or the single sign-on page) until someone is signed in;
 *   <li>{@link #PUBLIC}: the settings the login page shows, signing in and out ({@link SessionController} answers who
 *       is signed in itself), the health check the load balancer asks, and the local H2 console (which has its own
 *       login, and exists only in the local profile).
 * </ul>
 * The signed-in user is the login page's session or, with the ninaa profile, the single sign-on's token
 * ({@link CurrentUser}, {@link TokenSignIn}). Without one: 401; with a token that gives no access: 403. On top of that,
 * {@link #isAdminRequest admin requests} (widget builder and editor, switching widgets on and off, the chat's
 * suggestions and vocabulary) need a user who may manage widgets, where widget admin is on (403). The controllers check
 * the admin rule again, so it holds even if a path here is missed.
 */
@Component
@Order(AuthFilter.ORDER)
public class AuthFilter extends OncePerRequestFilter {

    /**
     * Right after Spring's request context filter (-105), which CurrentUser reads, and before the rest: the place
     * Spring Security's filters take.
     */
    static final int ORDER = -100;

    /** Paths open to everyone, for every method. */
    static final Set<String> PUBLIC = Set.of("/api/settings", "/api/session", "/actuator/health",
            "/actuator/health/**", "/h2-console", "/h2-console/**");

    private static final AntPathMatcher PATHS = new AntPathMatcher();

    private final CurrentUser currentUser;
    private final WidgetAdminAccess widgetAdmin;
    private final ObjectMapper json;

    public AuthFilter(CurrentUser currentUser, WidgetAdminAccess widgetAdmin, ObjectMapper json) {
        this.currentUser = currentUser;
        this.widgetAdmin = widgetAdmin;
        this.json = json;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = path(request);
        if (!isPublic(request.getMethod(), path)) {
            try {
                currentUser.require();
                if (isAdminRequest(request.getMethod(), path, request.getParameter("all"))) widgetAdmin.require();
            } catch (ResponseStatusException e) {
                refuse(request, response, e);
                return;
            }
        }
        chain.doFilter(request, response);
    }

    /** The request's path inside the application, without the context path. */
    static String path(HttpServletRequest request) {
        return request.getRequestURI().substring(request.getContextPath().length());
    }

    /** Whether anyone may make this request, signed in or not. */
    static boolean isPublic(String method, String path) {
        if (PUBLIC.stream().anyMatch(p -> PATHS.match(p, path))) return true;
        boolean read = "GET".equals(method) || "HEAD".equals(method);
        return read && !under(path, "/api") && !under(path, "/actuator");
    }

    /** Whether the request manages widgets: only for users who may, where widget admin is on. */
    static boolean isAdminRequest(String method, String path, String allParameter) {
        if (under(path, "/api/widget-builder") || under(path, "/api/widget-editor")) return true;
        if ("PUT".equals(method) && (PATHS.match("/api/widgets/*/enabled", path)
                || path.equals("/api/chat/suggestions") || path.equals("/api/chat/vocabulary"))) {
            return true;
        }
        // The catalog with switched-off widgets too (GET /api/widgets?all=true) is for the On/Off switches.
        return "GET".equals(method) && path.equals("/api/widgets") && "true".equalsIgnoreCase(allParameter);
    }

    private static boolean under(String path, String prefix) {
        return path.equals(prefix) || path.startsWith(prefix + "/");
    }

    /** The same problem detail (RFC 9457) the controllers answer with, so the page reads every refusal alike. */
    private void refuse(HttpServletRequest request, HttpServletResponse response, ResponseStatusException e)
            throws IOException {
        HttpStatus status = HttpStatus.valueOf(e.getStatusCode().value());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", "about:blank");
        body.put("title", status.getReasonPhrase());
        body.put("status", status.value());
        body.put("detail", e.getReason());
        body.put("instance", path(request));
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        json.writeValue(response.getOutputStream(), body);
    }
}
