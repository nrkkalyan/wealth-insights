package com.omega.insights.user;

import com.omega.insights.access.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A user's own dashboard. Who is signed in comes from GET /api/session. */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final DashboardService dashboards;
    private final CurrentUser currentUser;

    public UserController(DashboardService dashboards, CurrentUser currentUser) {
        this.dashboards = dashboards;
        this.currentUser = currentUser;
    }

    @GetMapping("/{id}/dashboard")
    public Dashboard dashboard(@PathVariable String id) {
        currentUser.requireSelf(id);
        return dashboards.get(id);
    }

    @PutMapping("/{id}/dashboard")
    public Dashboard save(@PathVariable String id, @Valid @RequestBody Dashboard dashboard) {
        currentUser.requireSelf(id);
        return dashboards.save(id, dashboard);
    }

    /** Resets the dashboard to the user's role default and returns it. */
    @DeleteMapping("/{id}/dashboard")
    public Dashboard reset(@PathVariable String id) {
        currentUser.requireSelf(id);
        return dashboards.reset(id);
    }
}
