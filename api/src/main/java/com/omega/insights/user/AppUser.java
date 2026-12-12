package com.omega.insights.user;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;

/** A dashboard user. The role's default widgets are the starting point of the user's own dashboard. */
@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    private String id;
    private String name;
    private String role;
    private String initials;

    /** What the user may do: an access_role code (admin, business). */
    @Column(name = "access_role")
    private String accessRole;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "app_user_default_widget", joinColumns = @JoinColumn(name = "user_id"))
    @OrderColumn(name = "position")
    @Column(name = "widget_id")
    private List<String> defaultWidgets = new ArrayList<>();

    /** False until the user's dashboard was first built, so an emptied dashboard is not refilled. */
    private boolean dashboardInitialized;

    protected AppUser() {}

    public AppUser(String id, String name, String role, String initials, List<String> defaultWidgets) {
        this.id = id;
        this.name = name;
        this.role = role;
        this.initials = initials;
        this.defaultWidgets = new ArrayList<>(defaultWidgets);
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getRole() { return role; }
    public String getInitials() { return initials; }
    public String getAccessRole() { return accessRole; }
    public List<String> getDefaultWidgets() { return defaultWidgets; }
    public boolean isDashboardInitialized() { return dashboardInitialized; }
    public void setDashboardInitialized(boolean dashboardInitialized) { this.dashboardInitialized = dashboardInitialized; }
}
