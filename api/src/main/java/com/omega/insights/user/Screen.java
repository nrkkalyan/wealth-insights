package com.omega.insights.user;

/** A screen as the page sees it: a tab with its name. Its widgets come from its own dashboard endpoint. */
public record Screen(long id, String name) {

    static Screen of(DashboardScreen s) {
        return new Screen(s.getId(), s.getName());
    }
}
