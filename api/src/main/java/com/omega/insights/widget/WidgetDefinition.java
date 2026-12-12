package com.omega.insights.widget;

/**
 * A row of the widget table: its catalog metadata plus the SQL behind it.
 *
 * @param dataKind       kpi, category, series or table: the shape {@link #dataQuery} returns (from widget_visual)
 * @param valueFormat    how kpi, category and series values are shown; null for tables
 * @param tableColumnSet columns of a table widget; null for other widgets
 * @param enabled        false hides the widget from the catalog and dashboards, and its data endpoints answer 404
 * @param custom         true for widgets made with the widget builder (they have a widget_builder_spec row)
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
        boolean custom) {

    public WidgetMeta meta() {
        return new WidgetMeta(id, title, description, entity, visual, visualLabel, size, enabled, custom);
    }

    /** What GET /api/widgets returns for each entry. */
    public record WidgetMeta(String id, String title, String description, String entity, String visual,
                             String visualLabel, WidgetSize size, boolean enabled, boolean custom) {}
}
