package com.omega.insights.widget;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Types;
import java.time.temporal.TemporalAccessor;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Runs a widget's queries, as stored in the widget table, and shapes the result for the web page.
 * Nothing here knows about any particular widget: what it shows is entirely in the database.
 */
@Service
@Transactional(readOnly = true)
public class WidgetService {

    /** Turns a result row into a map keyed by the camelCase form of each snake_case column name. */
    public static final RowMapper<Map<String, Object>> RECORD = (rs, n) -> {
        ResultSetMetaData meta = rs.getMetaData();
        Map<String, Object> row = new LinkedHashMap<>();
        for (int i = 1; i <= meta.getColumnCount(); i++) {
            row.put(camelCase(meta.getColumnLabel(i)), jsonValue(rs.getObject(i)));
        }
        return row;
    };

    private static final RowMapper<WidgetData.Item> ITEM =
            (rs, n) -> new WidgetData.Item(rs.getString(1), toLong(rs.getObject(2)));

    private final WidgetCatalog catalog;
    private final StoredQueries queries;

    public WidgetService(WidgetCatalog catalog, StoredQueries queries) {
        this.catalog = catalog;
        this.queries = queries;
    }

    public WidgetData data(String widgetId) {
        WidgetDefinition def = definition(widgetId);
        List<ColumnSpec> columns = "table".equals(def.dataKind()) ? catalog.columns(def.tableColumnSet()) : List.of();
        List<StatusBand> bands = "kpi".equals(def.dataKind()) ? catalog.statusBands(def.id()) : List.of();
        return run(def.dataKind(), def.dataQuery(), def.valueFormat(), columns, catalog.rowLink(def.tableColumnSet()),
                bands, new MapSqlParameterSource());
    }

    /**
     * Runs a data query and shapes its result by data kind. Also used by the widget builder's preview.
     *
     * @param columns the columns of a table; ignored otherwise
     * @param rowLink the record view a click on a table row opens, or null
     * @param bands   the status bands of a kpi; ignored otherwise
     * @param params  named parameters of the query (record views: :id)
     */
    public WidgetData run(String dataKind, String dataQuery, String valueFormat, List<ColumnSpec> columns,
                          ColumnSpec.Link rowLink, List<StatusBand> bands, MapSqlParameterSource params) {
        // Stored SQL: as the read-only login when there is one, and always rolled back (StoredQueries).
        return queries.inRollback(() ->
                run(queries.jdbc(), dataKind, dataQuery, valueFormat, columns, rowLink, bands, params));
    }

    /** As above, on the given connection settings (the widget editor caps rows and time for SQL being written). */
    public static WidgetData run(NamedParameterJdbcOperations jdbc, String dataKind, String dataQuery,
                                 String valueFormat, List<ColumnSpec> columns, ColumnSpec.Link rowLink,
                                 List<StatusBand> bands, MapSqlParameterSource params) {
        return switch (dataKind) {
            case "kpi" -> kpi(jdbc, dataQuery, valueFormat, bands, params);
            case "category" -> new WidgetData.Category(jdbc.query(dataQuery, params, ITEM), valueFormat);
            case "series" -> new WidgetData.Series(jdbc.query(dataQuery, params, ITEM), valueFormat);
            case "table" -> new WidgetData.Table(columns, jdbc.query(dataQuery, params, RECORD), rowLink);
            default -> throw new IllegalStateException("Unknown data kind " + dataKind);
        };
    }

    /** Records behind the widget; category, when given, narrows them to one chart category. */
    public DetailSet details(String widgetId, String category) {
        WidgetDefinition def = definition(widgetId);
        String cat = category == null || category.isBlank() ? null : category;
        var params = new MapSqlParameterSource().addValue("category", cat, Types.VARCHAR);
        String title = cat == null ? def.detailTitle() : def.detailTitle() + " · " + cat;
        List<Map<String, Object>> records =
                queries.inRollback(() -> queries.jdbc().query(def.detailQuery(), params, RECORD));
        return new DetailSet(title, catalog.columns(def.detailColumnSet()), records, catalog.rowLink(def.detailColumnSet()));
    }

    private static WidgetData.Kpi kpi(NamedParameterJdbcOperations jdbc, String dataQuery, String valueFormat, List<StatusBand> bands,
                               MapSqlParameterSource params) {
        record Result(long value, String caption) {}
        Result r = jdbc.query(dataQuery, params, (ResultSet rs) -> {
            if (!rs.next()) return new Result(0, null);
            String caption = rs.getMetaData().getColumnCount() >= 2 ? rs.getString(2) : null;
            return new Result(toLong(rs.getObject(1)), caption);
        });
        StatusBand band = bands.stream()
                .filter(b -> b.fromValue() == null || r.value() >= b.fromValue())
                .max(Comparator.comparing(b -> b.fromValue() == null ? Long.MIN_VALUE : b.fromValue()))
                .orElse(null);
        return new WidgetData.Kpi(r.value(), valueFormat, r.caption(),
                band == null ? null : band.status(), band == null ? null : band.label(),
                bands.isEmpty() ? null : List.copyOf(bands));
    }

    private WidgetDefinition definition(String widgetId) {
        return catalog.find(widgetId)
                .filter(WidgetDefinition::enabled)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Unknown or disabled widget: " + widgetId));
    }

    public static String camelCase(String column) {
        StringBuilder sb = new StringBuilder();
        boolean upper = false;
        for (char c : column.toLowerCase().toCharArray()) {
            if (c == '_') {
                upper = true;
            } else {
                sb.append(upper ? Character.toUpperCase(c) : c);
                upper = false;
            }
        }
        return sb.toString();
    }

    /** Whole numbers become longs, dates ISO strings; everything else is sent as the driver returns it. */
    static Object jsonValue(Object v) throws SQLException {
        if (v instanceof BigDecimal bd) {
            return bd.stripTrailingZeros().scale() <= 0 ? (Object) bd.longValueExact() : (Object) bd.doubleValue();
        }
        if (v instanceof java.sql.Date d) return d.toLocalDate().toString();
        if (v instanceof TemporalAccessor t) return t.toString();
        if (v instanceof java.sql.Clob clob) return clob.getSubString(1, (int) clob.length());
        return v;
    }

    public static long toLong(Object v) {
        if (v == null) return 0;
        if (v instanceof BigDecimal bd) return bd.setScale(0, RoundingMode.HALF_UP).longValueExact();
        if (v instanceof Double || v instanceof Float) return Math.round(((Number) v).doubleValue());
        if (v instanceof Number n) return n.longValue();
        throw new IllegalStateException("Expected a number, got " + v);
    }

}
