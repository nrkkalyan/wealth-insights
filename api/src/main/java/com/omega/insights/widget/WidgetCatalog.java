package com.omega.insights.widget;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Reads the widget catalog tables: widget, widget_entity, widget_visual, column_set_column and widget_status_band. */
@Repository
public class WidgetCatalog {

    private static final String SELECT_WIDGET = """
            SELECT w.widget_id, w.title, w.description, w.entity_code, w.visual, v.label AS visual_label,
                   v.data_kind, w.value_format, w.default_w, w.default_h, w.min_w, w.min_h, w.data_query,
                   w.table_column_set, w.detail_title, w.detail_column_set, w.detail_query, w.enabled,
                   CASE WHEN EXISTS (SELECT 1 FROM ui_widget_builder_spec s WHERE s.widget_id = w.widget_id)
                        THEN 1 ELSE 0 END AS custom,
                   COALESCE((SELECT CASE WHEN a.sql_function IN ('COUNT', 'SUM') THEN 1 ELSE 0 END
                             FROM ui_widget_builder_spec s JOIN ui_widget_aggregate a ON a.code = s.aggregate_code
                             WHERE s.widget_id = w.widget_id), w.additive) AS additive
            FROM ui_widget w
            JOIN ui_widget_visual v ON v.code = w.visual
            JOIN ui_widget_entity e ON e.code = w.entity_code
            """;

    private static final RowMapper<WidgetDefinition> WIDGET = (rs, n) -> new WidgetDefinition(
            rs.getString("widget_id"),
            rs.getString("title"),
            rs.getString("description"),
            rs.getString("entity_code"),
            rs.getString("visual"),
            rs.getString("visual_label"),
            rs.getString("data_kind"),
            rs.getString("value_format"),
            new WidgetSize(rs.getInt("default_w"), rs.getInt("default_h"), rs.getInt("min_w"), rs.getInt("min_h")),
            rs.getString("data_query"),
            rs.getString("table_column_set"),
            rs.getString("detail_title"),
            rs.getString("detail_column_set"),
            rs.getString("detail_query"),
            rs.getBoolean("enabled"),
            rs.getBoolean("custom"),
            rs.getBoolean("additive"));

    private final JdbcTemplate jdbc;

    public WidgetCatalog(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Every widget, grouped by entity, in catalog order. */
    public List<WidgetDefinition> all() {
        return jdbc.query(SELECT_WIDGET + " ORDER BY e.sort_order, w.sort_order", WIDGET);
    }

    /** The enabled widgets, in catalog order. */
    public List<WidgetDefinition> enabled() {
        return jdbc.query(SELECT_WIDGET + " WHERE w.enabled = 1 ORDER BY e.sort_order, w.sort_order", WIDGET);
    }

    /** Switches a widget on or off; false when there is no such widget. */
    public boolean setEnabled(String widgetId, boolean enabled) {
        return jdbc.update("UPDATE ui_widget SET enabled = ? WHERE widget_id = ?", enabled, widgetId) == 1;
    }

    public Optional<WidgetDefinition> find(String widgetId) {
        return jdbc.query(SELECT_WIDGET + " WHERE w.widget_id = ?", WIDGET, widgetId).stream().findFirst();
    }

    /** Every visual, in display order, with when it suits a widget. */
    public List<VisualOption> visuals() {
        return jdbc.query("""
                SELECT code, label, data_kind, part_of_whole, max_items, needs_status_bands
                FROM ui_widget_visual ORDER BY sort_order
                """, (rs, n) -> new VisualOption(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBoolean(4),
                rs.getObject(5, Integer.class), rs.getBoolean(6)));
    }

    /** The visuals that suit a widget, by its definition: its own visual is always among them. */
    public List<String> suitableVisuals(WidgetDefinition def) {
        List<StatusBand> bands = "kpi".equals(def.dataKind()) ? statusBands(def.id()) : List.of();
        boolean parts = partOfWhole(def.valueFormat());
        return visuals().stream()
                .filter(v -> v.code().equals(def.visual())
                        || v.unsuitableFor(def.dataKind(), def.additive(), parts, bands) == null)
                .map(VisualOption::code).toList();
    }

    /** Why the visual does not suit the widget, or null when it does. */
    public String unsuitable(VisualOption visual, WidgetDefinition def, List<StatusBand> bands) {
        return visual.unsuitableFor(def.dataKind(), def.additive(), partOfWhole(def.valueFormat()), bands);
    }

    /**
     * Whether values in this format can be parts of a whole (value_format.part_of_whole). No format, or one not in
     * the table, counts as plain amounts.
     */
    public boolean partOfWhole(String valueFormat) {
        if (valueFormat == null) return true;
        return jdbc.queryForList("SELECT part_of_whole FROM ui_value_format WHERE code = ?", Boolean.class, valueFormat)
                .stream().findFirst().orElse(true);
    }

    public WidgetDefinition.WidgetMeta meta(WidgetDefinition def) {
        return def.meta(suitableVisuals(def));
    }

    public Optional<VisualOption> visual(String code) {
        return visuals().stream().filter(v -> v.code().equals(code)).findFirst();
    }

    /** The catalog's groups, in display order. */
    public List<String> entities() {
        return jdbc.queryForList("SELECT code FROM ui_widget_entity ORDER BY sort_order", String.class);
    }

    public List<ColumnSpec> columns(String columnSetId) {
        return jdbc.query("""
                SELECT column_key, header, value_format, link_view, link_key FROM ui_column_set_column
                WHERE column_set_id = ? ORDER BY position
                """, (rs, n) -> new ColumnSpec(rs.getString(1), rs.getString(2), rs.getString(3),
                ColumnSpec.link(rs.getString(4), rs.getString(5))), columnSetId);
    }

    /** The record view a click on a row of this column set opens, or null. */
    public ColumnSpec.Link rowLink(String columnSetId) {
        if (columnSetId == null) return null;
        return jdbc.query("SELECT row_link_view, row_link_key FROM ui_column_set WHERE column_set_id = ?",
                (rs, n) -> ColumnSpec.link(rs.getString(1), rs.getString(2)), columnSetId)
                .stream().filter(java.util.Objects::nonNull).findFirst().orElse(null);
    }

    public List<StatusBand> statusBands(String widgetId) {
        return jdbc.query("""
                SELECT from_value, status, label FROM ui_widget_status_band
                WHERE widget_id = ? ORDER BY band_order
                """, (rs, n) -> new StatusBand(rs.getObject(1, Long.class), rs.getString(2), rs.getString(3)),
                widgetId);
    }
}
