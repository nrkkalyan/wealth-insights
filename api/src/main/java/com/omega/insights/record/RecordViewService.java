package com.omega.insights.record;

import com.omega.insights.widget.ColumnSpec;
import com.omega.insights.widget.StoredQueries;
import com.omega.insights.widget.WidgetCatalog;
import com.omega.insights.widget.WidgetService;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Builds record views from the record_view and record_view_section tables. */
@Service
@Transactional(readOnly = true)
public class RecordViewService {

    private record ViewRow(String code, String entity, String titleColumn, String subtitleColumn, String headerQuery,
                           String headerColumnSet) {}

    private record SectionRow(String title, String visual, String dataKind, String valueFormat, String columnSet,
                              String query) {}

    private final JdbcTemplate jdbc;
    private final StoredQueries queries;
    private final WidgetCatalog catalog;
    private final WidgetService widgets;

    public RecordViewService(JdbcTemplate jdbc, StoredQueries queries, WidgetCatalog catalog,
                             WidgetService widgets) {
        this.jdbc = jdbc;
        this.queries = queries;
        this.catalog = catalog;
        this.widgets = widgets;
    }

    public RecordView get(String viewCode, String id) {
        ViewRow view = jdbc.query("""
                SELECT code, entity_code, title_column, subtitle_column, header_query, header_column_set
                FROM ui_record_view WHERE code = ?
                """, (rs, n) -> new ViewRow(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getString(6)), viewCode).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown record view: " + viewCode));

        MapSqlParameterSource params = new MapSqlParameterSource("id", id);
        // Stored SQL: as the read-only login when there is one, and always rolled back (StoredQueries).
        Map<String, Object> record = queries.inRollback(() ->
                        queries.jdbc().query(view.headerQuery(), params, WidgetService.RECORD)).stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No " + viewCode + " " + id));

        List<RecordView.Section> sections = jdbc.query("""
                SELECT s.title, s.visual, v.data_kind, s.value_format, s.column_set, s.section_query
                FROM ui_record_view_section s JOIN ui_widget_visual v ON v.code = s.visual
                WHERE s.view_code = ? ORDER BY s.position
                """, (rs, n) -> new SectionRow(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
                rs.getString(5), rs.getString(6)), viewCode).stream()
                .map(s -> new RecordView.Section(s.title(), s.visual(), widgets.run(s.dataKind(), s.query(),
                        s.valueFormat(), s.columnSet() == null ? List.of() : catalog.columns(s.columnSet()),
                        catalog.rowLink(s.columnSet()), List.of(), params)))
                .toList();

        List<ColumnSpec> fields = catalog.columns(view.headerColumnSet());
        return new RecordView(view.code(), view.entity(), id, text(record, view.titleColumn()),
                view.subtitleColumn() == null ? null : text(record, view.subtitleColumn()), fields, record, sections);
    }

    private static String text(Map<String, Object> record, String column) {
        return Objects.toString(record.get(WidgetService.camelCase(column)), null);
    }
}
