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

/**
 * A user's screens (named dashboards shown as tabs) and the widgets on each. A user's first screen comes from their
 * role's default widgets; screens they add start empty.
 */
@Service
@Transactional
public class DashboardService {

    private static final int COLS = 12;
    private static final int MAX_SCREENS = 20;
    private static final int MAX_NAME = 40;
    private static final String FIRST_SCREEN = "My dashboard";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository users;
    private final DashboardWidgetRepository widgets;
    private final DashboardScreenRepository screenRepo;
    private final WidgetCatalog catalog;
    private final JdbcTemplate jdbc;
    private final WidgetAdminAccess access;

    public DashboardService(AppUserRepository users, DashboardWidgetRepository widgets,
                            DashboardScreenRepository screenRepo, WidgetCatalog catalog, JdbcTemplate jdbc,
                            WidgetAdminAccess access) {
        this.users = users;
        this.widgets = widgets;
        this.screenRepo = screenRepo;
        this.catalog = catalog;
        this.jdbc = jdbc;
        this.access = access;
    }

    @Transactional(readOnly = true)
    /** The user as the page sees them, with their access role. */
    public UserDto profile(String userId) {
        return jdbc.query("""
                SELECT u.id, u.name, u.role, u.initials, r.code, r.label, r.manage_widgets
                FROM app_user u JOIN app_access_role r ON r.code = u.access_role
                WHERE u.id = ?
                """, (rs, n) -> new UserDto(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getString(6), access.enabledHere() && rs.getBoolean(7)), userId)
                .stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown user: " + userId));
    }

    // ---------- screens ----------

    /** The user's screens in tab order; the first time, one screen ("My dashboard") with their role's widgets. */
    public List<Screen> screens(String userId) {
        return screenRows(user(userId)).stream().map(Screen::of).toList();
    }

    /** Adds an empty screen after the others. A blank name becomes the first free "Screen n". */
    public Screen createScreen(String userId, String name) {
        AppUser user = user(userId);
        List<DashboardScreen> screens = screenRows(user);
        if (screens.size() >= MAX_SCREENS) throw bad("You can have up to " + MAX_SCREENS + " screens");
        String clean = name == null || name.isBlank() ? freeName(screens) : screenName(name, screens, null);
        int position = screens.stream().mapToInt(DashboardScreen::getPosition).max().orElse(-1) + 1;
        return Screen.of(screenRepo.save(new DashboardScreen(user.getId(), clean, position)));
    }

    public Screen renameScreen(String userId, long screenId, String name) {
        DashboardScreen screen = screen(userId, screenId);
        screen.setName(screenName(name, screenRepo.findByUserIdOrderByPositionAscIdAsc(userId), screen.getId()));
        return Screen.of(screen);
    }

    /** Puts the screens in this order; every screen of the user is listed once. */
    public List<Screen> orderScreens(String userId, List<Long> order) {
        List<DashboardScreen> screens = screenRows(user(userId));
        Map<Long, DashboardScreen> byId = screens.stream()
                .collect(Collectors.toMap(DashboardScreen::getId, Function.identity()));
        if (order.size() != screens.size() || !byId.keySet().equals(new HashSet<>(order))) {
            throw bad("List each of your screens once");
        }
        for (int i = 0; i < order.size(); i++) byId.get(order.get(i)).setPosition(i);
        return order.stream().map(id -> Screen.of(byId.get(id))).toList();
    }

    /** Deletes a screen and its widgets; the last screen stays. Returns the screens left. */
    public List<Screen> deleteScreen(String userId, long screenId) {
        DashboardScreen screen = screen(userId, screenId);
        List<DashboardScreen> screens = screenRepo.findByUserIdOrderByPositionAscIdAsc(userId);
        if (screens.size() <= 1) throw bad("Your last screen cannot be deleted");
        widgets.deleteByScreenId(screen.getId());
        screenRepo.delete(screen);
        List<DashboardScreen> left = screens.stream().filter(s -> !s.getId().equals(screen.getId())).toList();
        for (int i = 0; i < left.size(); i++) left.get(i).setPosition(i);
        return left.stream().map(Screen::of).toList();
    }

    // ---------- a screen's dashboard ----------

    /** The user's first screen (GET /api/users/{id}/dashboard, from before there were screens). */
    public Dashboard get(String userId) {
        return get(userId, firstScreen(userId));
    }

    public Dashboard save(String userId, Dashboard dashboard) {
        return save(userId, firstScreen(userId), dashboard);
    }

    public Dashboard reset(String userId) {
        return reset(userId, firstScreen(userId));
    }

    /** The screen's widgets, without disabled ones (their rows are kept, so they come back when re-enabled). */
    public Dashboard get(String userId, long screenId) {
        DashboardScreen screen = screen(userId, screenId);
        Set<String> enabled = enabledWidgetIds();
        // A chosen visual that no longer suits the widget (an admin changed it) falls back to the widget's own.
        Map<String, List<String>> suitable = new java.util.HashMap<>();
        return toDashboard(widgets.findByScreenIdOrderByPosition(screen.getId()).stream()
                .filter(r -> enabled.contains(r.getWidgetId()))
                .map(r -> r.getVisual() == null || suitable.computeIfAbsent(r.getWidgetId(),
                        id -> catalog.suitableVisuals(catalog.find(id).orElseThrow())).contains(r.getVisual())
                        ? r
                        : new DashboardWidget(userId, r.getScreenId(), r.getInstanceId(), r.getWidgetId(),
                                r.getPosition(), r.getX(), r.getY(), r.getW(), r.getH(), null))
                .toList());
    }

    public Dashboard save(String userId, long screenId, Dashboard dashboard) {
        DashboardScreen screen = screen(userId, screenId);
        Map<String, Dashboard.GridItem> layout = dashboard.layout().stream()
                .collect(Collectors.toMap(Dashboard.GridItem::i, Function.identity(), (a, b) -> b));
        Set<String> enabled = enabledWidgetIds();
        // Instance ids are unique per user, across their screens.
        Set<String> elsewhere = widgets.findByUserId(userId).stream()
                .filter(r -> !screen.getId().equals(r.getScreenId()))
                .map(DashboardWidget::getInstanceId).collect(Collectors.toSet());
        Set<String> seen = new HashSet<>();
        List<DashboardWidget> rows = new ArrayList<>();
        for (Dashboard.WidgetInstance w : dashboard.widgets()) {
            if (!enabled.contains(w.widgetId())) throw bad("Unknown or disabled widget: " + w.widgetId());
            if (!seen.add(w.instanceId()) || elsewhere.contains(w.instanceId())) {
                throw bad("Duplicate instance: " + w.instanceId());
            }
            Dashboard.GridItem g = layout.get(w.instanceId());
            if (g == null) throw bad("No layout for instance: " + w.instanceId());
            rows.add(new DashboardWidget(userId, screen.getId(), w.instanceId(), w.widgetId(), rows.size(), g.x(),
                    g.y(), g.w(), g.h(), chosenVisual(w)));
        }
        List<DashboardWidget> visible = List.copyOf(rows);
        // The page never sees disabled widgets, so keep their saved rows as they are.
        for (DashboardWidget old : widgets.findByScreenIdOrderByPosition(screen.getId())) {
            if (!enabled.contains(old.getWidgetId()) && !seen.contains(old.getInstanceId())) {
                rows.add(new DashboardWidget(userId, screen.getId(), old.getInstanceId(), old.getWidgetId(),
                        rows.size(), old.getX(), old.getY(), old.getW(), old.getH(), old.getVisual()));
            }
        }
        replace(screen, rows);
        return toDashboard(visible);
    }

    /** Replaces the screen's widgets with the user's role default widgets. */
    public Dashboard reset(String userId, long screenId) {
        DashboardScreen screen = screen(userId, screenId);
        List<DashboardWidget> rows = defaultRows(user(userId), screen.getId());
        replace(screen, rows);
        return toDashboard(rows);
    }

    /** The visual a user chose for a widget: null for the widget's own; 400 when it does not suit the widget. */
    private String chosenVisual(Dashboard.WidgetInstance w) {
        if (w.visual() == null || w.visual().isBlank()) return null;
        WidgetDefinition def = catalog.find(w.widgetId()).orElseThrow();
        if (w.visual().equals(def.visual())) return null;
        VisualOption visual = catalog.visual(w.visual()).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown visual: " + w.visual()));
        String why = catalog.unsuitable(visual, def, catalog.statusBands(def.id()));
        if (why != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, def.title() + ": " + why);
        return visual.code();
    }

    private Set<String> enabledWidgetIds() {
        return catalog.enabled().stream().map(WidgetDefinition::id).collect(Collectors.toSet());
    }

    private void replace(DashboardScreen screen, List<DashboardWidget> rows) {
        widgets.deleteByScreenId(screen.getId());
        widgets.flush();
        widgets.saveAll(rows);
    }

    /** The role's default widgets, placed one after another in the first free spots. */
    private List<DashboardWidget> defaultRows(AppUser user, Long screenId) {
        List<Dashboard.GridItem> placed = new ArrayList<>();
        List<DashboardWidget> rows = new ArrayList<>();
        for (String widgetId : user.getDefaultWidgets()) {
            var def = catalog.find(widgetId);
            if (def.isEmpty() || !def.get().enabled()) continue;
            WidgetSize size = def.get().size();
            String instanceId = newInstanceId(widgetId);
            int[] spot = findSpot(placed, size.w(), size.h());
            placed.add(new Dashboard.GridItem(instanceId, spot[0], spot[1], size.w(), size.h()));
            rows.add(new DashboardWidget(user.getId(), screenId, instanceId, widgetId, rows.size(), spot[0], spot[1],
                    size.w(), size.h(), null));
        }
        return rows;
    }

    /** The user's screens; the first time, their first screen with the role's default widgets. */
    private List<DashboardScreen> screenRows(AppUser user) {
        List<DashboardScreen> screens = screenRepo.findByUserIdOrderByPositionAscIdAsc(user.getId());
        if (!screens.isEmpty()) return screens;
        DashboardScreen first = screenRepo.save(new DashboardScreen(user.getId(), FIRST_SCREEN, 0));
        // Only the very first time: a user who emptied their dashboard keeps it empty.
        widgets.saveAll(user.isDashboardInitialized() ? List.of() : defaultRows(user, first.getId()));
        user.setDashboardInitialized(true);
        return List.of(first);
    }

    private long firstScreen(String userId) {
        return screenRows(user(userId)).getFirst().getId();
    }

    /** The user's own screen; 404 for anyone else's, so their ids are not confirmed. */
    private DashboardScreen screen(String userId, long screenId) {
        return screenRepo.findById(screenId).filter(s -> s.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown screen: " + screenId));
    }

    /** A trimmed name, 1 to 40 characters, that no other screen of the user has (ignoring case). */
    private static String screenName(String name, List<DashboardScreen> screens, Long except) {
        String clean = name == null ? "" : name.trim().replaceAll("\\s+", " ");
        if (clean.isEmpty()) throw bad("Give the screen a name");
        if (clean.length() > MAX_NAME) throw bad("A screen name can be up to " + MAX_NAME + " characters");
        boolean taken = screens.stream()
                .anyMatch(s -> !s.getId().equals(except) && s.getName().equalsIgnoreCase(clean));
        if (taken) throw bad("You already have a screen called " + clean);
        return clean;
    }

    private static String freeName(List<DashboardScreen> screens) {
        for (int n = screens.size() + 1; ; n++) {
            String name = "Screen " + n;
            if (screens.stream().noneMatch(s -> s.getName().equalsIgnoreCase(name))) return name;
        }
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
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
