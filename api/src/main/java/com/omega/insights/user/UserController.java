package com.omega.insights.user;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final DashboardService dashboards;

    public UserController(DashboardService dashboards) {
        this.dashboards = dashboards;
    }

    @GetMapping
    public List<UserDto> users() {
        return dashboards.users();
    }

    @GetMapping("/{id}/dashboard")
    public Dashboard dashboard(@PathVariable String id) {
        return dashboards.get(id);
    }

    @PutMapping("/{id}/dashboard")
    public Dashboard save(@PathVariable String id, @Valid @RequestBody Dashboard dashboard) {
        return dashboards.save(id, dashboard);
    }

    /** Resets the dashboard to the user's role default and returns it. */
    @DeleteMapping("/{id}/dashboard")
    public Dashboard reset(@PathVariable String id) {
        return dashboards.reset(id);
    }
}
