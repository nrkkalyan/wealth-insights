package com.omega.insights.user;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/** One widget placed on one of a user's screens, with its grid position. */
@Entity
@Table(name = "app_dashboard_widget", indexes = {@Index(columnList = "userId"), @Index(columnList = "screenId")})
public class DashboardWidget {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String userId;
    private Long screenId;
    private String instanceId;
    private String widgetId;
    private int position;
    private int x;
    private int y;
    private int w;
    private int h;
    /** Another visual this user shows the widget as, or null for the widget's own. */
    private String visual;

    protected DashboardWidget() {}

    public DashboardWidget(String userId, Long screenId, String instanceId, String widgetId, int position, int x, int y,
                           int w, int h, String visual) {
        this.userId = userId;
        this.screenId = screenId;
        this.instanceId = instanceId;
        this.widgetId = widgetId;
        this.position = position;
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.visual = visual;
    }

    public String getUserId() { return userId; }
    public Long getScreenId() { return screenId; }
    public String getInstanceId() { return instanceId; }
    public String getWidgetId() { return widgetId; }
    public int getPosition() { return position; }
    public int getX() { return x; }
    public int getY() { return y; }
    public int getW() { return w; }
    public int getH() { return h; }
    public String getVisual() { return visual; }
}
