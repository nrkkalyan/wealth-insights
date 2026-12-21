package com.omega.insights.editor;

import com.omega.insights.widget.ColumnSpec;
import com.omega.insights.widget.DetailSet;
import com.omega.insights.widget.StatusBand;
import com.omega.insights.widget.WidgetCatalog;
import com.omega.insights.widget.WidgetData;
import com.omega.insights.widget.WidgetDefinition;
import com.omega.insights.widget.WidgetService;
import com.omega.insights.widget.WidgetSize;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.Types;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Changes any widget that was not made with the widget builder: its texts, visual, size, SQL and columns.
 *
 * <p>The SQL is the admin's own, so it is kept on a short lead: one SELECT (or WITH) statement, run in a read-only
 * transaction that is always rolled back, with a row cap and a time limit. Saving first runs both queries and checks
 * their results fit the visual and the columns, so a saved widget always works.
 *
 * <p>Column sets can be shared by several widgets and record views. Changed columns are therefore written to a
 * column set of the widget's own ({@code widget-<id>-table} or {@code -detail}), never into a shared one.
 */
@Service
public class WidgetEditorService {

    static final int MAX_ROWS = 200;
    static final int PREVIEW_RECORDS = 50;
    static final int QUERY_SECONDS = 10;
    static final int GRID_COLUMNS = 12;
    static final int MAX_ROWS_HIGH = 30;

    private static final Pattern SELECT = Pattern.compile("(?is)^(select|with)\\b.*");
    private static final Set<Integer> NUMBER_TYPES = Set.of(Types.TINYINT, Types.SMALLINT, Types.INTEGER,
            Types.BIGINT, Types.DECIMAL, Types.NUMERIC, Types.REAL, Types.FLOAT, Types.DOUBLE);

    private final WidgetCatalog catalog;
    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate capped;
    private final TransactionTemplate readOnly;
    private final TransactionTemplate write;

    public WidgetEditorService(WidgetCatalog catalog, JdbcTemplate jdbc, DataSource dataSource,
                               PlatformTransactionManager transactions) {
        this.catalog = catalog;
        this.jdbc = jdbc;
        JdbcTemplate limited = new JdbcTemplate(dataSource);
        limited.setMaxRows(MAX_ROWS);
        limited.setQueryTimeout(QUERY_SECONDS);
        this.capped = new NamedParameterJdbcTemplate(limited);
        this.readOnly = new TransactionTemplate(transactions);
        this.readOnly.setReadOnly(true);
        this.readOnly.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.write = new TransactionTemplate(transactions);
    }

    public EditorOptions options() {
        return new EditorOptions(
                catalog.entities(),
                catalog.visuals(),
                jdbc.query("SELECT code, entity_code FROM ui_record_view ORDER BY code",
                        (rs, n) -> new EditorOptions.RecordView(rs.getString(1), rs.getString(2))),
                jdbc.query("SELECT code, label, part_of_whole FROM ui_value_format ORDER BY sort_order",
                        (rs, n) -> new EditorOptions.Format(rs.getString(1), rs.getString(2), rs.getBoolean(3))),
                choices("ui_kpi_status"));
    }

    /** The rows of a code list (value_format, kpi_status), in display order. */
    private List<EditorOptions.Choice> choices(String table) {
        return jdbc.query("SELECT code, label FROM " + table + " ORDER BY sort_order",
                (rs, n) -> new EditorOptions.Choice(rs.getString(1), rs.getString(2)));
    }

    private Set<String> codes(String table) {
        return choices(table).stream().map(EditorOptions.Choice::code).collect(java.util.stream.Collectors.toSet());
    }

    /** The widget as the editor shows it. Custom widgets are returned too, marked, so the page can send them on. */
    public WidgetEdit read(String id) {
        WidgetDefinition d = catalog.find(id).orElseThrow(() -> notFound(id));
        boolean table = d.tableColumnSet() != null;
        return new WidgetEdit(d.id(), d.custom(), d.title(), d.description(), d.entity(), d.visual(), d.valueFormat(),
                d.size(), d.dataQuery(),
                table ? catalog.columns(d.tableColumnSet()) : List.of(),
                table ? catalog.rowLink(d.tableColumnSet()) : null,
                catalog.statusBands(d.id()), d.additive(), d.detailTitle(), d.detailQuery(),
                catalog.columns(d.detailColumnSet()), catalog.rowLink(d.detailColumnSet()));
    }

    // ---------- preview ----------

    /** Runs both queries of a widget being edited, without saving anything. */
    public EditPreview preview(WidgetEdit raw) {
        WidgetEdit e = clean(raw);
        String dataKind = dataKind(e.visual());
        return readOnly.execute(tx -> {
            tx.setRollbackOnly();

            WidgetData data = null;
            String dataError = null;
            List<String> dataColumns = List.of();
            try {
                Probe p = probe("The widget query", e.dataQuery(), new MapSqlParameterSource());
                dataColumns = p.keys();
                dataError = dataKind == null ? "Pick a visual" : shapeProblem(dataKind, p);
                if (dataError == null && "table".equals(dataKind)) {
                    dataError = columnsProblem("The table", e.tableColumns(), e.tableRowLink(), p.keys());
                }
                if (dataError == null) {
                    data = WidgetService.run(capped, dataKind, e.dataQuery(), valueFormat(dataKind, e.valueFormat()),
                            e.tableColumns(), e.tableRowLink(), e.statusBands(), new MapSqlParameterSource());
                }
            } catch (ResponseStatusException ex) {
                dataError = ex.getReason();
            } catch (DataAccessException ex) {
                dataError = sqlError(ex);
            } catch (IllegalStateException | ArithmeticException ex) {
                dataError = ex.getMessage();
            }

            DetailSet detail = null;
            String detailError = null;
            List<String> detailColumns = List.of();
            int detailRowCount = 0;
            try {
                Probe p = probe("The records query", e.detailQuery(), categoryParam());
                detailColumns = p.keys();
                detailRowCount = p.rows().size();
                detailError = columnsProblem("The records table", e.detailColumns(), e.detailRowLink(), p.keys());
                if (detailError == null) {
                    detail = new DetailSet(e.detailTitle(), e.detailColumns(),
                            p.rows().subList(0, Math.min(PREVIEW_RECORDS, p.rows().size())), e.detailRowLink());
                }
            } catch (ResponseStatusException ex) {
                detailError = ex.getReason();
            } catch (DataAccessException ex) {
                detailError = sqlError(ex);
            }
            return new EditPreview(data, dataError, dataColumns, detail, detailError, detailColumns, detailRowCount);
        });
    }

    // ---------- save ----------

    public WidgetEdit save(String id, WidgetEdit raw) {
        WidgetDefinition current = builtIn(id);
        WidgetEdit e = clean(raw);
        String dataKind = dataKind(e.visual());
        validate(e, dataKind);
        // The visual may change to any that suits the widget's data; the kind of data stays as it is.
        boolean parts = catalog.partOfWhole(valueFormat(dataKind, e.valueFormat()));
        String why = catalog.visual(e.visual()).orElseThrow()
                .unsuitableFor(current.dataKind(), e.additive(), parts,
                        "kpi".equals(dataKind) ? e.statusBands() : List.of());
        if (why != null) throw bad(why);
        EditPreview check = preview(e);
        if (check.dataError() != null) throw bad("Widget query: " + check.dataError());
        if (check.detailError() != null) throw bad("Records query: " + check.detailError());

        write.executeWithoutResult(tx -> {
            boolean table = "table".equals(dataKind);
            String tableSet = table
                    ? columnSet(current.tableColumnSet(), id, "table", e.tableColumns(), e.tableRowLink())
                    : null;
            String detailSet = columnSet(current.detailColumnSet(), id, "detail", e.detailColumns(),
                    e.detailRowLink());
            WidgetSize s = e.size();
            jdbc.update("""
                    UPDATE ui_widget SET title = ?, description = ?, entity_code = ?, visual = ?, value_format = ?,
                           default_w = ?, default_h = ?, min_w = ?, min_h = ?, data_query = ?, table_column_set = ?,
                           detail_title = ?, detail_column_set = ?, detail_query = ?, additive = ?
                    WHERE widget_id = ?
                    """, e.title(), e.description(), e.entity(), e.visual(), valueFormat(dataKind, e.valueFormat()),
                    s.w(), s.h(), s.minW(), s.minH(), e.dataQuery(), tableSet, e.detailTitle(), detailSet,
                    e.detailQuery(), e.additive(), id);
            // The widget's own table columns are no longer needed once it stops being a table.
            String ownTable = ownSetId(id, "table");
            if (ownTable.equals(current.tableColumnSet()) && !ownTable.equals(tableSet)) deleteSet(ownTable);

            jdbc.update("DELETE FROM ui_widget_status_band WHERE widget_id = ?", id);
            if ("kpi".equals(dataKind)) {
                for (int i = 0; i < e.statusBands().size(); i++) {
                    StatusBand b = e.statusBands().get(i);
                    jdbc.update("""
                            INSERT INTO ui_widget_status_band (widget_id, band_order, from_value, status, label)
                            VALUES (?, ?, ?, ?, ?)
                            """, id, i + 1, b.fromValue(), b.status(), b.label());
                }
            }
            // Dashboards keep their layout, but no widget may be smaller than its new minimum.
            // CASE, not GREATEST: SQL Server has GREATEST only from 2022.
            jdbc.update("UPDATE app_dashboard_widget SET w = CASE WHEN w < ? THEN ? ELSE w END, h = CASE WHEN h < ? THEN ? ELSE h END WHERE widget_id = ?",
                    s.minW(), s.minH(), s.minW(), s.minH(), id);
        });
        return read(id);
    }

    /** The column set to use: the current one when the columns are unchanged, otherwise the widget's own. */
    private String columnSet(String currentId, String widgetId, String part, List<ColumnSpec> columns,
                             ColumnSpec.Link rowLink) {
        if (currentId != null && catalog.columns(currentId).equals(columns)
                && Objects.equals(catalog.rowLink(currentId), rowLink)) {
            return currentId;
        }
        String own = ownSetId(widgetId, part);
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM ui_column_set WHERE column_set_id = ?",
                Integer.class, own);
        if (exists != null && exists > 0) {
            jdbc.update("UPDATE ui_column_set SET row_link_view = ?, row_link_key = ? WHERE column_set_id = ?",
                    linkView(rowLink), linkKey(rowLink), own);
            jdbc.update("DELETE FROM ui_column_set_column WHERE column_set_id = ?", own);
        } else {
            jdbc.update("""
                    INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key)
                    VALUES (?, ?, ?, ?)
                    """, own, setDescription(widgetId, part), linkView(rowLink), linkKey(rowLink));
        }
        for (int i = 0; i < columns.size(); i++) {
            ColumnSpec c = columns.get(i);
            jdbc.update("""
                    INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format,
                                                   link_view, link_key)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, own, i + 1, c.key(), c.header(), c.format(), linkView(c.link()), linkKey(c.link()));
        }
        return own;
    }

    private void deleteSet(String setId) {
        jdbc.update("DELETE FROM ui_column_set_column WHERE column_set_id = ?", setId);
        jdbc.update("DELETE FROM ui_column_set WHERE column_set_id = ?", setId);
    }

    /** The id of a column set that belongs to one widget; column_set_id holds at most 40 characters. */
    static String ownSetId(String widgetId, String part) {
        String id = "widget-" + widgetId + "-" + part;
        return id.length() <= 40 ? id : "widget-" + Integer.toHexString(widgetId.hashCode()) + "-" + part;
    }

    private static String setDescription(String widgetId, String part) {
        return "Widget " + widgetId + ": " + ("table".equals(part) ? "table columns" : "records columns");
    }

    // ---------- Liquibase ----------

    /**
     * A Liquibase changeset that brings the widget, as it is now, to another environment's database (where the
     * widget exists from the seed data).
     */
    public String changeset(String id) {
        WidgetEdit e = read(id);
        if (Boolean.TRUE.equals(e.custom())) throw customWidget(id);
        WidgetDefinition d = catalog.find(id).orElseThrow();
        String dataKind = dataKind(e.visual());
        String stamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));

        StringBuilder sql = new StringBuilder("--liquibase formatted sql\n\n");
        sql.append("--changeset omega-insights:widget-").append(id).append("-edit-").append(stamp).append('\n');
        sql.append("--comment: Widget ").append(oneLine(e.title()))
                .append(", as changed with the widget editor.\n\n");
        for (String part : List.of("table", "detail")) {
            String setId = "table".equals(part) ? d.tableColumnSet() : d.detailColumnSet();
            if (ownSetId(id, part).equals(setId)) {
                appendColumnSet(sql, id, setId, part,
                        "table".equals(part) ? e.tableColumns() : e.detailColumns(),
                        "table".equals(part) ? e.tableRowLink() : e.detailRowLink());
            }
        }
        WidgetSize s = e.size();
        sql.append("UPDATE ui_widget SET\n")
                .append("    title = ").append(literal(e.title()))
                .append(", description = ").append(literal(e.description())).append(",\n")
                .append("    entity_code = ").append(literal(e.entity()))
                .append(", visual = ").append(literal(e.visual()))
                .append(", value_format = ").append(literal(e.valueFormat())).append(",\n")
                .append("    default_w = ").append(s.w()).append(", default_h = ").append(s.h())
                .append(", min_w = ").append(s.minW()).append(", min_h = ").append(s.minH()).append(",\n")
                .append("    data_query = ").append(literal(e.dataQuery())).append(",\n")
                .append("    table_column_set = ").append(literal(d.tableColumnSet())).append(",\n")
                .append("    detail_title = ").append(literal(e.detailTitle()))
                .append(", detail_column_set = ").append(literal(d.detailColumnSet())).append(",\n")
                .append("    detail_query = ").append(literal(e.detailQuery()))
                .append(", additive = ").append(Boolean.TRUE.equals(e.additive()) ? "1" : "0").append('\n')
                .append("WHERE widget_id = ").append(literal(id)).append(";\n\n");
        sql.append("DELETE FROM ui_widget_status_band WHERE widget_id = ").append(literal(id)).append(";\n");
        if ("kpi".equals(dataKind) && !e.statusBands().isEmpty()) {
            sql.append("INSERT INTO ui_widget_status_band (widget_id, band_order, from_value, status, label) VALUES\n");
            List<String> rows = new ArrayList<>();
            for (int i = 0; i < e.statusBands().size(); i++) {
                StatusBand b = e.statusBands().get(i);
                rows.add("    (" + literal(id) + ", " + (i + 1) + ", "
                        + (b.fromValue() == null ? "NULL" : b.fromValue().toString()) + ", " + literal(b.status())
                        + ", " + literal(b.label()) + ")");
            }
            sql.append(String.join(",\n", rows)).append(";\n");
        }
        sql.append('\n');
        sql.append("UPDATE app_dashboard_widget SET w = CASE WHEN w < ").append(s.minW()).append(" THEN ")
                .append(s.minW()).append(" ELSE w END, h = CASE WHEN h < ").append(s.minH()).append(" THEN ")
                .append(s.minH()).append(" ELSE h END WHERE widget_id = ").append(literal(id)).append(";\n\n");
        sql.append("-- To undo, export the widget as it should be and apply that as a new changeset.\n");
        sql.append("--rollback not required\n");
        return sql.toString();
    }

    private static void appendColumnSet(StringBuilder sql, String widgetId, String setId, String part,
                                        List<ColumnSpec> columns, ColumnSpec.Link rowLink) {
        String id = literal(setId);
        sql.append("INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key)\n")
                .append("SELECT ").append(id).append(", ").append(literal(setDescription(widgetId, part)))
                .append(", NULL, NULL FROM ui_widget WHERE widget_id = ").append(literal(widgetId))
                .append("\n    AND NOT EXISTS (SELECT 1 FROM ui_column_set WHERE column_set_id = ").append(id)
                .append(");\n");
        sql.append("UPDATE ui_column_set SET row_link_view = ").append(literal(linkView(rowLink)))
                .append(", row_link_key = ").append(literal(linkKey(rowLink)))
                .append(" WHERE column_set_id = ").append(id).append(";\n");
        sql.append("DELETE FROM ui_column_set_column WHERE column_set_id = ").append(id).append(";\n");
        sql.append("INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, ")
                .append("link_view, link_key) VALUES\n");
        List<String> rows = new ArrayList<>();
        for (int i = 0; i < columns.size(); i++) {
            ColumnSpec c = columns.get(i);
            rows.add("    (" + id + ", " + (i + 1) + ", " + literal(c.key()) + ", " + literal(c.header()) + ", "
                    + literal(c.format()) + ", " + literal(linkView(c.link())) + ", " + literal(linkKey(c.link()))
                    + ")");
        }
        sql.append(String.join(",\n", rows)).append(";\n\n");
    }

    // ---------- checks ----------

    private void validate(WidgetEdit e, String dataKind) {
        if (dataKind == null) throw bad("Unknown visual: " + e.visual());
        if (!catalog.entities().contains(e.entity())) throw bad("Unknown record type: " + e.entity());
        if (!"table".equals(dataKind) && !codes("ui_value_format").contains(e.valueFormat())) {
            throw bad("Pick a number format");
        }
        WidgetSize s = e.size();
        if (s.minW() < 1 || s.minW() > s.w() || s.w() > GRID_COLUMNS) {
            throw bad("Width: the minimum must be at least 1 and the default at most " + GRID_COLUMNS
                    + ", with the minimum no more than the default");
        }
        if (s.minH() < 1 || s.minH() > s.h() || s.h() > MAX_ROWS_HIGH) {
            throw bad("Height: the minimum must be at least 1 and the default at most " + MAX_ROWS_HIGH
                    + ", with the minimum no more than the default");
        }
        if ("kpi".equals(dataKind)) {
            for (StatusBand b : e.statusBands()) {
                if (!codes("ui_kpi_status").contains(b.status())) {
                    throw bad("A status band needs a status: " + String.join(", ",
                            choices("ui_kpi_status").stream().map(EditorOptions.Choice::code).toList()));
                }
                if (b.label() == null || b.label().isBlank() || b.label().length() > 60) {
                    throw bad("Every status band needs a label of at most 60 characters");
                }
            }
        }
    }

    private record Probe(List<String> keys, List<Boolean> numeric, List<Map<String, Object>> rows) {}

    /** Runs a query (row capped, time limited) and reports its columns, even when it returns no rows. */
    private Probe probe(String what, String sql, MapSqlParameterSource params) {
        if (sql == null || sql.isBlank()) throw bad(what + " is empty");
        if (sql.contains(";")) throw bad(what + " must be a single statement, without ';'");
        if (!SELECT.matcher(sql).matches()) throw bad(what + " must start with SELECT or WITH");
        return capped.query(sql, params, (ResultSet rs) -> {
            ResultSetMetaData meta = rs.getMetaData();
            List<String> keys = new ArrayList<>();
            List<Boolean> numeric = new ArrayList<>();
            for (int i = 1; i <= meta.getColumnCount(); i++) {
                keys.add(WidgetService.camelCase(meta.getColumnLabel(i)));
                numeric.add(NUMBER_TYPES.contains(meta.getColumnType(i)));
            }
            List<Map<String, Object>> rows = new ArrayList<>();
            int n = 0;
            while (rs.next()) rows.add(WidgetService.RECORD.mapRow(rs, n++));
            return new Probe(List.copyOf(keys), List.copyOf(numeric), rows);
        });
    }

    /** Why the query's result does not fit the visual, or null when it does. */
    private static String shapeProblem(String dataKind, Probe p) {
        int n = p.keys().size();
        return switch (dataKind) {
            case "kpi" -> n >= 1 && p.numeric().get(0) ? null
                    : "A KPI query returns one row: a number, then an optional caption";
            case "category" -> n >= 2 && p.numeric().get(1) ? null
                    : "A chart query returns a label and a number per row";
            case "series" -> n >= 2 && p.numeric().get(1) ? null
                    : "A trend query returns a period label and a number per row, oldest first";
            case "table" -> n >= 1 ? null : "A table query must return columns";
            default -> "Unknown data kind " + dataKind;
        };
    }

    /** Why the columns do not fit the query's result, or null when they do. */
    private String columnsProblem(String what, List<ColumnSpec> columns, ColumnSpec.Link rowLink, List<String> keys) {
        if (columns.isEmpty()) return what + " needs at least one column";
        List<String> views = jdbc.queryForList("SELECT code FROM ui_record_view", String.class);
        List<String> seen = new ArrayList<>();
        for (ColumnSpec c : columns) {
            if (c.key() == null) return "Every column needs a key";
            if (seen.contains(c.key())) return "Column " + c.key() + " is listed twice";
            seen.add(c.key());
            if (!keys.contains(c.key())) return "The query returns no column " + c.key() + " (it returns "
                    + String.join(", ", keys) + ")";
            if (c.header() == null || c.header().length() > 100) return "Column " + c.key() + " needs a header";
            if (c.format() != null && !codes("ui_value_format").contains(c.format())) return "Unknown format " + c.format();
            String linkProblem = linkProblem("Column " + c.key() + "'s link", c.link(), views, keys);
            if (linkProblem != null) return linkProblem;
        }
        return linkProblem("The row link", rowLink, views, keys);
    }

    private static String linkProblem(String what, ColumnSpec.Link link, List<String> views, List<String> keys) {
        if (link == null) return null;
        if (!views.contains(link.view())) return what + " opens an unknown record view: " + link.view();
        if (link.key() == null || !keys.contains(link.key())) {
            return what + " needs the id column of the record it opens; the query returns no column " + link.key();
        }
        return null;
    }

    /** Blank strings become null, and links without a view are dropped. */
    private static WidgetEdit clean(WidgetEdit e) {
        return new WidgetEdit(e.id(), e.custom(), trim(e.title()), trim(e.description()), e.entity(), e.visual(),
                blankToNull(e.valueFormat()), e.size(), strip(e.dataQuery()),
                e.tableColumns().stream().map(WidgetEditorService::clean).toList(), clean(e.tableRowLink()),
                e.statusBands().stream().map(b -> new StatusBand(b.fromValue(), blankToNull(b.status()),
                        trim(b.label()))).toList(),
                e.additive(), trim(e.detailTitle()), strip(e.detailQuery()),
                e.detailColumns().stream().map(WidgetEditorService::clean).toList(), clean(e.detailRowLink()));
    }

    private static ColumnSpec clean(ColumnSpec c) {
        return new ColumnSpec(blankToNull(c.key()), trim(c.header()), blankToNull(c.format()), clean(c.link()));
    }

    private static ColumnSpec.Link clean(ColumnSpec.Link l) {
        return l == null || blankToNull(l.view()) == null ? null : new ColumnSpec.Link(l.view(), blankToNull(l.key()));
    }

    /** The query without surrounding blanks and a trailing ';'. */
    private static String strip(String sql) {
        if (sql == null) return null;
        String s = sql.strip();
        while (s.endsWith(";")) s = s.substring(0, s.length() - 1).strip();
        return s;
    }

    private String dataKind(String visual) {
        if (visual == null) return null;
        return jdbc.query("SELECT data_kind FROM ui_widget_visual WHERE code = ?", (rs, n) -> rs.getString(1), visual)
                .stream().findFirst().orElse(null);
    }

    private static String valueFormat(String dataKind, String valueFormat) {
        if ("table".equals(dataKind)) return null;
        return valueFormat == null ? "number" : valueFormat;
    }

    private WidgetDefinition builtIn(String id) {
        WidgetDefinition d = catalog.find(id).orElseThrow(() -> notFound(id));
        if (d.custom()) throw customWidget(id);
        return d;
    }

    private static MapSqlParameterSource categoryParam() {
        return new MapSqlParameterSource().addValue("category", null, Types.VARCHAR);
    }

    /** The database's own message, without the statement H2 appends to it. */
    private static String sqlError(DataAccessException e) {
        String m = String.valueOf(e.getMostSpecificCause().getMessage());
        int cut = m.indexOf("; SQL statement:");
        if (cut < 0) cut = m.indexOf("\n");
        if (cut > 0) m = m.substring(0, cut);
        return m.length() > 400 ? m.substring(0, 400) + "…" : m;
    }

    private static String linkView(ColumnSpec.Link l) {
        return l == null ? null : l.view();
    }

    private static String linkKey(ColumnSpec.Link l) {
        return l == null ? null : l.key();
    }

    private static String trim(String s) {
        return s == null ? null : s.strip();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static String oneLine(String s) {
        return s.replaceAll("[\\r\\n]+", " ");
    }

    static String literal(String value) {
        // N'...': a Unicode (NVARCHAR) literal, so SQL Server keeps every character; H2 reads it as a plain string.
        return value == null ? "NULL" : "N'" + value.replace("'", "''") + "'";
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException notFound(String id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown widget: " + id);
    }

    private static ResponseStatusException customWidget(String id) {
        return new ResponseStatusException(HttpStatus.CONFLICT,
                id + " was made with the widget builder: change it there");
    }
}
