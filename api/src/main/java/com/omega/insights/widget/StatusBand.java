package com.omega.insights.widget;

/** A row of widget_status_band: from fromValue upwards (null = no lower bound) a KPI shows this status. */
public record StatusBand(Long fromValue, String status, String label) {}
