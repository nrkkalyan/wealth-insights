package com.omega.insights.widget;

import java.util.List;
import java.util.Map;

/** Underlying records behind a widget, shown in the details panel and maximized view. */
public record DetailSet(String title, List<ColumnSpec> columns, List<Map<String, Object>> rows) {}
