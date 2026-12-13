package com.omega.insights.user;

import com.omega.insights.access.WidgetAdminAccess;
import com.omega.insights.widget.VisualOption;
import com.omega.insights.widget.WidgetCatalog;
import com.omega.insights.widget.WidgetDefinition;
import com.omega.insights.widget.WidgetSize;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Loads, saves and resets per-user dashboards. A user's first dashboard comes from their role's default widgets. */
@Service
@Transactional
public class DashboardService {

    private static final int COLS = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository users;
    private final DashboardWidgetRepository widgets;
    private final WidgetCatalog catalog;
    private final JdbcTemplate jdbc;
    private final WidgetAdminAccess access;

    public DashboardService(AppUserRepository users, DashboardWidgetRepository widgets, WidgetCatalog catalog,
                            JdbcTemplate jdbc, WidgetAdminAccess access) {
        this.users = users;
        this.widgets = widgets;
        this.catalog = catalog;
        this.jdbc = jdbc;
        this.access = access;
    }

    @Transactional(readOnly = true)
    /** The user as the page sees them, with their access role. */
    public UserDto profile(String userId) {
        return jdbc.query("""
                SELECT u.id, u.name, u.role, u.initials, r.code, r.label, r.manage_widgets
                FROM app_user u JOIN access_role r ON r.code = u.access_role
                WHERE u.id = ?
                """, (rs, n) -> new UserDto(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getString(6), access.enabledHere() && rs.getBoolean(7)), userId)
                .stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown user: " + userId));
    }

    /** The user's dashboard, without disabled widgets (their rows are kept, so they come back when re-enabled). */
    public Dashboard get(String userId) {
        AppUser user = user(userId);
        if (!user.isDashboardInitialized()) return reset(userId);
        Set<String> enabled = enabledWidgetIds();
        // A chosen visual that no longer suits the widget (an admin changed it) falls back to the widget's own.
        Map<String, List<String>> suitable = new java.util.HashMap<>();
        return toDashboard(widgets.findByUserIdOrderByPosition(userId).stream()
                .filter(r -> enabled.contains(r.getWidgetId()))
                .map(r -> r.getVisual() == null || suitable.computeIfAbsent(r.getWidgetId(),
                        id -> catalog.suitableVisuals(catalog.find(id).orElseThrow())).contains(r.getVisual())
                        ? r
                        : new DashboardWidget(userId, r.getInstanceId(), r.getWidgetId(), r.getPosition(), r.getX(),
                                r.getY(), r.getW(), r.getH(), null))
                .toList());
    }

    public Dashboard save(String userId, Dashboard dashboard) {
        AppUser user = user(userId);
        Map<String, Dashboard.GridItem> layout = dashboard.layout().stream()
                .collect(Collectors.toMap(Dashboard.GridItem::i, Function.identity(), (a, b) -> b));
        Set<String> enabled = enabledWidgetIds();
        Set<String> seen = new HashSet<>();
        List<DashboardWidget> rows = new ArrayList<>();
        for (Dashboard.WidgetInstance w : dashboard.widgets()) {
            if (!enabled.contains(w.widgetId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown or disabled widget: " + w.widgetId());
            }
            if (!seen.add(w.instanceId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate instance: " + w.instanceId());
            }
            Dashboard.GridItem g = layout.get(w.instanceId());
            if (g == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No layout for instance: " + w.instanceId());
            }
            rows.add(new DashboardWidget(userId, w.instanceId(), w.widgetId(), rows.size(), g.x(), g.y(), g.w(), g.h(),
                    chosenVisual(w)));
        }
        List<DashboardWidget> visible = List.copyOf(rows);
        // The page never sees disabled widgets, so keep their saved rows as they are.
        for (DashboardWidget old : widgets.findByUserIdOrderByPosition(userId)) {
            if (!enabled.contains(old.getWidgetId()) && !seen.contains(old.getInstanceId())) {
                rows.add(new DashboardWidget(userId, old.getInstanceId(), old.getWidgetId(), rows.size(),
                        old.getX(), old.getY(), old.getW(), old.getH(), old.getVisual()));
            }
        }
        replace(user, rows);
        return toDashboard(visible);
    }

    /** Replaces the user's dashboard with their role's default widgets. */
    public Dashboard reset(String userId) {
        AppUser user = user(userId);
        List<Dashboard.GridItem> placed = new ArrayList<>();
        List<DashboardWidget> rows = new ArrayList<>();
        for (String widgetId : user.getDefaultWidgets()) {
            var def = catalog.find(widgetId);
            if (def.isEmpty() || !def.get().enabled()) continue;
            WidgetSize size = def.get().size();
            String instanceId = newInstanceId(widgetId);
            int[] spot = findSpot(placed, size.w(), size.h());
            placed.add(new Dashboard.GridItem(instanceId, spot[0], spot[1], size.w(), size.h()));
            rows.add(new DashboardWidget(userId, instanceId, widgetId, rows.size(), spot[0], spot[1], size.w(), size.h(),
                    null));
        }
        replace(user, rows);
        return toDashboard(rows);
    }

    /** The visual a user chose for a widget: null for the widget's own; 400 when it does not suit the widget. */
    private String chosenVisual(Dashboard.WidgetInstance w) {
        if (w.visual() == null || w.visual().isBlank()) return null;
        WidgetDefinition def = catalog.find(w.widgetId()).orElseThrow();
        if (w.visual().equals(def.visual())) return null;
        VisualOption visual = catalog.visual(w.visual()).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown visual: " + w.visual()));
        String why = visual.unsuitableFor(def, catalog.statusBands(def.id()));
        if (why != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, def.title() + ": " + why);
        return visual.code();
    }

    private Set<String> enabledWidgetIds() {
        return catalog.enabled().stream().map(WidgetDefinition::id).collect(Collectors.toSet());
    }

    private void replace(AppUser user, List<DashboardWidget> rows) {
        widgets.deleteByUserId(user.getId());
        widgets.saveAll(rows);
        user.setDashboardInitialized(true);
    }

    private AppUser user(String userId) {
        return users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown user: " + userId));
    }

    private static Dashboard toDashboard(List<DashboardWidget> rows) {
        return new Dashboard(
                rows.stream().map(r -> new Dashboard.WidgetInstance(r.getInstanceId(), r.getWidgetId(), r.getVisual()))
                        .toList(),
                rows.stream().map(r -> new Dashboard.GridItem(r.getInstanceId(), r.getX(), r.getY(), r.getW(), r.getH()))
                        .toList());
    }

    /** First free spot for a w×h widget, scanning row by row, left to right. */
    static int[] findSpot(List<Dashboard.GridItem> layout, int w, int h) {
        for (int y = 0; ; y++) {
            for (int x = 0; x + w <= COLS; x++) {
                final int fx = x, fy = y;
                boolean occupied = layout.stream().anyMatch(it ->
                        fx < it.x() + it.w() && fx + w > it.x() && fy < it.y() + it.h() && fy + h > it.y());
                if (!occupied) return new int[] {x, y};
            }
        }
    }

    private static String newInstanceId(String widgetId) {
        return widgetId + "--" + Long.toString(RANDOM.nextLong(36L * 36 * 36 * 36 * 36 * 36), 36);
    }
}
