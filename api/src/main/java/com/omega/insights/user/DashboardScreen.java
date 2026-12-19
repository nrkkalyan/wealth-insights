package com.omega.insights.user;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** One of a user's screens: a named dashboard with its own widgets, shown as a tab in position order. */
@Entity
@Table(name = "app_dashboard_screen")
public class DashboardScreen {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String userId;
    private String name;
    private int position;

    protected DashboardScreen() {}

    public DashboardScreen(String userId, String name, int position) {
        this.userId = userId;
        this.name = name;
        this.position = position;
    }

    public Long getId() { return id; }
    public String getUserId() { return userId; }
    public String getName() { return name; }
    public int getPosition() { return position; }
    public void setName(String name) { this.name = name; }
    public void setPosition(int position) { this.position = position; }
}
