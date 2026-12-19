package com.omega.insights.widget;

import java.util.List;

/**
 * A row of the widget table: its catalog metadata plus the SQL behind it.
 *
 * @param dataKind       kpi, category, series or table: the shape {@link #dataQuery} returns (from ui_widget_visual)
 * @param valueFormat    how kpi, category and series values are shown; null for tables
 * @param tableColumnSet columns of a table widget; null for other widgets
 * @param enabled        false hides the widget from the catalog and dashboards, and its data endpoints answer 404
 * @param custom         true for widgets made with the widget builder (they have a widget_builder_spec row)
 * @param additive       its category values add up to a total, so part-of-whole visuals suit it (builder widgets:
 *                       when their aggregate is count or sum)
 */
public record WidgetDefinition(
        String id,
        String title,
        String description,
        String entity,
        String visual,
        String visualLabel,
        String dataKind,
        String valueFormat,
        WidgetSize size,
        String dataQuery,
        String tableColumnSet,
        String detailTitle,
        String detailColumnSet,
        String detailQuery,
        boolean enabled,
        boolean custom,
        boolean additive) {

    /** @param visuals the visuals that suit this widget (its own among them), in display order */
    public WidgetMeta meta(List<String> visuals) {
        return new WidgetMeta(id, title, description, entity, visual, visualLabel, dataKind, size, enabled, custom,
                additive, visuals);
    }

    /** What GET /api/widgets returns for each entry. */
    public record WidgetMeta(String id, String title, String description, String entity, String visual,
                             String visualLabel, String dataKind, WidgetSize size, boolean enabled, boolean custom,
                             boolean additive, List<String> visuals) {}
}
