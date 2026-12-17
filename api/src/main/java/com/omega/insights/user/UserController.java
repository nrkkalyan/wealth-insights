package com.omega.insights.user;

import com.omega.insights.access.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * A user's own screens (named dashboards) and the widgets on each. Who is signed in comes from GET /api/session.
 * /api/users/{id}/dashboard, from before there were screens, is the user's first screen.
 */
@RestController
@RequestMapping("/api/users/{id}")
public class UserController {

    private final DashboardService dashboards;
    private final CurrentUser currentUser;

    public UserController(DashboardService dashboards, CurrentUser currentUser) {
        this.dashboards = dashboards;
        this.currentUser = currentUser;
    }

    /** name: blank for "Screen n" (when creating). */
    public record ScreenName(@Size(max = 200) String name) {}

    public record ScreenOrder(@NotNull List<@NotNull Long> screenIds) {}

    // ---------- screens ----------

    @GetMapping("/screens")
    public List<Screen> screens(@PathVariable String id) {
        currentUser.requireSelf(id);
        return dashboards.screens(id);
    }

    /** Adds an empty screen after the others. */
    @PostMapping("/screens")
    @ResponseStatus(HttpStatus.CREATED)
    public Screen createScreen(@PathVariable String id, @Valid @RequestBody ScreenName body) {
        currentUser.requireSelf(id);
        return dashboards.createScreen(id, body.name());
    }

    /** Renames a screen. */
    @PutMapping("/screens/{screenId}")
    public Screen renameScreen(@PathVariable String id, @PathVariable long screenId,
                               @Valid @RequestBody ScreenName body) {
        currentUser.requireSelf(id);
        return dashboards.renameScreen(id, screenId, body.name());
    }

    /** Puts the screens (tabs) in this order. */
    @PutMapping("/screens")
    public List<Screen> orderScreens(@PathVariable String id, @Valid @RequestBody ScreenOrder body) {
        currentUser.requireSelf(id);
        return dashboards.orderScreens(id, body.screenIds());
    }

    /** Deletes a screen with its widgets (not the last one); returns the screens left. */
    @DeleteMapping("/screens/{screenId}")
    public List<Screen> deleteScreen(@PathVariable String id, @PathVariable long screenId) {
        currentUser.requireSelf(id);
        return dashboards.deleteScreen(id, screenId);
    }

    // ---------- a screen's widgets ----------

    @GetMapping("/screens/{screenId}/dashboard")
    public Dashboard screenDashboard(@PathVariable String id, @PathVariable long screenId) {
        currentUser.requireSelf(id);
        return dashboards.get(id, screenId);
    }

    @PutMapping("/screens/{screenId}/dashboard")
    public Dashboard saveScreen(@PathVariable String id, @PathVariable long screenId,
                                @Valid @RequestBody Dashboard dashboard) {
        currentUser.requireSelf(id);
        return dashboards.save(id, screenId, dashboard);
    }

    /** Resets the screen to the user's role default widgets and returns it. */
    @DeleteMapping("/screens/{screenId}/dashboard")
    public Dashboard resetScreen(@PathVariable String id, @PathVariable long screenId) {
        currentUser.requireSelf(id);
        return dashboards.reset(id, screenId);
    }

    // ---------- the first screen (before screens) ----------

    @GetMapping("/dashboard")
    public Dashboard dashboard(@PathVariable String id) {
        currentUser.requireSelf(id);
        return dashboards.get(id);
    }

    @PutMapping("/dashboard")
    public Dashboard save(@PathVariable String id, @Valid @RequestBody Dashboard dashboard) {
        currentUser.requireSelf(id);
        return dashboards.save(id, dashboard);
    }

    @DeleteMapping("/dashboard")
    public Dashboard reset(@PathVariable String id) {
        currentUser.requireSelf(id);
        return dashboards.reset(id);
    }
}
