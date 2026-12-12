package com.omega.insights.widget;

import java.util.List;
import java.util.Map;

/** Underlying records behind a widget, shown in the details panel and maximized view. */
@com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
public record DetailSet(String title, List<ColumnSpec> columns, List<Map<String, Object>> rows,
                        ColumnSpec.Link rowLink) {}
