package com.omega.insights.builder;

import com.omega.insights.widget.ColumnSpec;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Reads the builder's option tables and writes custom widgets (widget, widget_builder_spec and their column set). */
@Repository
class BuilderRepository {

    record SourceRow(String code, String label, String recordNoun, String entity, String viewName,
                     String detailTitle, String detailColumnSet, String detailOrder, String rowLinkView,
                     String rowLinkKey, String synonyms) {}

    record AggregateRow(String code, String label, String sqlFunction, boolean needsField) {}

    record VisualRow(String code, String label, String dataKind, int defaultW, int defaultH, int minW, int minH) {}

    private final JdbcTemplate jdbc;

    BuilderRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---------- options ----------

    List<SourceRow> sources() {
        return jdbc.query("""
                SELECT code, label, record_noun, entity_code, view_name, detail_title, detail_column_set, detail_order,
                       row_link_view, row_link_key, synonyms
                FROM ui_widget_source ORDER BY sort_order
                """, (rs, n) -> new SourceRow(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getString(6), rs.getString(7), rs.getString(8), rs.getString(9),
                rs.getString(10), rs.getString(11)));
    }

    Optional<SourceRow> source(String code) {
        return sources().stream().filter(s -> s.code().equals(code)).findFirst();
    }

    List<BuilderOptions.Field> fields(String sourceCode) {
        return jdbc.query("""
                SELECT column_name, label, field_role, value_format, link_view, link_key, synonyms
                FROM ui_widget_source_field WHERE source_code = ? ORDER BY sort_order
                """, (rs, n) -> new BuilderOptions.Field(rs.getString(1), rs.getString(2), rs.getString(3),
                rs.getString(4), rs.getString(5), rs.getString(6), BuilderOptions.synonyms(rs.getString(7))),
                sourceCode);
    }

    List<AggregateRow> aggregates() {
        return jdbc.query("SELECT code, label, sql_function, needs_field FROM ui_widget_aggregate ORDER BY sort_order",
                (rs, n) -> new AggregateRow(rs.getString(1), rs.getString(2), rs.getString(3), rs.getBoolean(4)));
    }

    List<VisualRow> visuals() {
        return jdbc.query("""
                SELECT code, label, data_kind, default_w, default_h, min_w, min_h FROM ui_widget_visual ORDER BY sort_order
                """, (rs, n) -> new VisualRow(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4),
                rs.getInt(5), rs.getInt(6), rs.getInt(7)));
    }

    /** The distinct values of a column, as text; the SQL is written from validated identifiers only. */
    List<String> distinctValues(String viewName, String column) {
        return jdbc.queryForList("SELECT DISTINCT CAST(" + column + " AS NVARCHAR(200)) AS v FROM " + viewName
                + " WHERE " + column + " IS NOT NULL ORDER BY v", String.class);
    }

    // ---------- custom widgets ----------

    List<CustomWidget> customWidgets() {
        return jdbc.query(SELECT_CUSTOM + " ORDER BY w.title", (rs, n) -> customWidget(rs));
    }

    Optional<CustomWidget> customWidget(String widgetId) {
        return jdbc.query(SELECT_CUSTOM + " WHERE w.widget_id = ?", (rs, n) -> customWidget(rs), widgetId)
                .stream().findFirst();
    }

    boolean widgetExists(String widgetId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM ui_widget WHERE widget_id = ?", Integer.class, widgetId) > 0;
    }

    void insert(String id, CustomWidget w, BuiltWidget b) {
        String columnSet = writeColumnSet(id, w.title(), b);
        Integer sortOrder = jdbc.queryForObject(
                "SELECT COALESCE(MAX(sort_order), 0) + 10 FROM ui_widget WHERE entity_code = ?", Integer.class, b.entity());
        jdbc.update("""
                INSERT INTO ui_widget (widget_id, entity_code, sort_order, title, description, visual, value_format,
                                    default_w, default_h, min_w, min_h, data_query, table_column_set,
                                    detail_title, detail_column_set, detail_query, enabled)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, id, b.entity(), sortOrder, w.title(), w.description(), b.visual(), b.valueFormat(),
                b.defaultW(), b.defaultH(), b.minW(), b.minH(), b.dataQuery(), columnSet,
                b.detailTitle(), b.detailColumnSet(), b.detailQuery(), w.enabled());
        jdbc.update("""
                INSERT INTO ui_widget_builder_spec (widget_id, source_code, aggregate_code, measure_field, group_field,
                                                 date_field, filter_field, filter_value, table_columns, sort_field,
                                                 sort_desc, row_limit)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, specArgs(id, w.spec()));
    }

    /** Rewrites a custom widget; it keeps its id, catalog position and its place on dashboards. */
    void update(String id, CustomWidget w, BuiltWidget b) {
        jdbc.update("UPDATE ui_widget SET table_column_set = NULL WHERE widget_id = ?", id);
        deleteColumnSet(id);
        String columnSet = writeColumnSet(id, w.title(), b);
        jdbc.update("""
                UPDATE ui_widget SET entity_code = ?, title = ?, description = ?, visual = ?, value_format = ?,
                                  min_w = ?, min_h = ?, data_query = ?, table_column_set = ?, detail_title = ?,
                                  detail_column_set = ?, detail_query = ?, enabled = ?
                WHERE widget_id = ?
                """, b.entity(), w.title(), w.description(), b.visual(), b.valueFormat(), b.minW(), b.minH(),
                b.dataQuery(), columnSet, b.detailTitle(), b.detailColumnSet(), b.detailQuery(), w.enabled(), id);
        // Grow dashboard tiles that are now below the visual's minimum size.
        // CASE, not GREATEST: SQL Server has GREATEST only from 2022.
        jdbc.update("UPDATE app_dashboard_widget SET w = CASE WHEN w < ? THEN ? ELSE w END, h = CASE WHEN h < ? THEN ? ELSE h END WHERE widget_id = ?",
                b.minW(), b.minH(), b.minW(), b.minH(), id);
        jdbc.update("DELETE FROM ui_widget_builder_spec WHERE widget_id = ?", id);
        jdbc.update("""
                INSERT INTO ui_widget_builder_spec (widget_id, source_code, aggregate_code, measure_field, group_field,
                                                 date_field, filter_field, filter_value, table_columns, sort_field,
                                                 sort_desc, row_limit)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, specArgs(id, w.spec()));
    }

    /** Deletes a custom widget, taking it off every dashboard and default list. */
    void delete(String id) {
        jdbc.update("DELETE FROM app_dashboard_widget WHERE widget_id = ?", id);
        jdbc.update("DELETE FROM app_user_default_widget WHERE widget_id = ?", id);
        jdbc.update("DELETE FROM ui_widget_status_band WHERE widget_id = ?", id);
        jdbc.update("DELETE FROM ui_widget_builder_spec WHERE widget_id = ?", id);
        jdbc.update("DELETE FROM ui_widget WHERE widget_id = ?", id);
        deleteColumnSet(id);
    }

    /** A table widget's column set has the widget's id; other visuals have none. */
    private String writeColumnSet(String id, String title, BuiltWidget b) {
        if (b.tableColumns().isEmpty()) return null;
        jdbc.update("""
                INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key) VALUES (?, ?, ?, ?)
                """, id, "Custom widget: " + title, b.rowLink() == null ? null : b.rowLink().view(),
                b.rowLink() == null ? null : b.rowLink().key());
        int position = 1;
        for (ColumnSpec c : b.tableColumns()) {
            jdbc.update("""
                    INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format,
                                                   link_view, link_key)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, id, position++, c.key(), c.header(), c.format(),
                    c.link() == null ? null : c.link().view(), c.link() == null ? null : c.link().key());
        }
        return id;
    }

    private void deleteColumnSet(String id) {
        jdbc.update("DELETE FROM ui_column_set_column WHERE column_set_id = ?", id);
        jdbc.update("DELETE FROM ui_column_set WHERE column_set_id = ?", id);
    }

    private static Object[] specArgs(String id, WidgetSpec s) {
        return new Object[] {id, s.source(), s.aggregate(), s.measureField(), s.groupField(), s.dateField(),
                s.filterField(), s.filterValue(),
                s.tableColumns() == null || s.tableColumns().isEmpty() ? null : String.join(",", s.tableColumns()),
                s.sortField(), s.sortDesc() == null || s.sortDesc(), s.limit()};
    }

    private static final String SELECT_CUSTOM = """
            SELECT w.widget_id, w.title, w.description, w.enabled, w.visual, s.source_code, s.aggregate_code,
                   s.measure_field, s.group_field, s.date_field, s.filter_field, s.filter_value, s.table_columns,
                   s.sort_field, s.sort_desc, s.row_limit
            FROM ui_widget w JOIN ui_widget_builder_spec s ON s.widget_id = w.widget_id
            """;

    private static CustomWidget customWidget(java.sql.ResultSet rs) throws java.sql.SQLException {
        String columns = rs.getString("table_columns");
        WidgetSpec spec = new WidgetSpec(rs.getString("source_code"), rs.getString("visual"),
                rs.getString("aggregate_code"), rs.getString("measure_field"), rs.getString("group_field"),
                rs.getString("date_field"), rs.getString("filter_field"), rs.getString("filter_value"),
                columns == null ? List.of() : Arrays.asList(columns.split(",")), rs.getString("sort_field"),
                rs.getBoolean("sort_desc"), rs.getObject("row_limit", Integer.class));
        return new CustomWidget(rs.getString("widget_id"), rs.getString("title"), rs.getString("description"),
                rs.getBoolean("enabled"), spec);
    }
}
