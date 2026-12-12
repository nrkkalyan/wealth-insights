package com.omega.insights.builder;

import java.util.List;

/**
 * How a custom widget is built. Which parts are used depends on the visual's data kind:
 * <ul>
 *   <li>kpi: aggregate (and measureField when the aggregate needs one)</li>
 *   <li>category (bar, hbar, donut): aggregate, measureField, groupField; limit = most categories shown</li>
 *   <li>series (line): aggregate, measureField, dateField; limit = number of months</li>
 *   <li>table: tableColumns, sortField, sortDesc; limit = number of rows</li>
 * </ul>
 * filterField and filterValue narrow any of them to the records where a dimension has one value.
 */
public record WidgetSpec(
        String source,
        String visual,
        String aggregate,
        String measureField,
        String groupField,
        String dateField,
        String filterField,
        String filterValue,
        List<String> tableColumns,
        String sortField,
        Boolean sortDesc,
        Integer limit) {}
