package com.omega.insights.builder;

import com.omega.insights.widget.ColumnSpec;
import com.omega.insights.widget.WidgetData;
import com.omega.insights.widget.WidgetCatalog;
import com.omega.insights.widget.WidgetService;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Builds custom widgets. The SQL is written here from the builder's option tables only: view and column names
 * come from ui_widget_source and ui_widget_source_field, functions from ui_widget_aggregate, and a filter value must be one
 * of the column's existing values. Nothing the page sends is put into SQL unchecked.
 */
@Service
@Transactional
public class BuilderService {

    /** What a widget built from a spec would show, and the SQL written for it. */
    public record Preview(WidgetData data, String dataKind, String sql) {}

    private static final Pattern IDENTIFIER = Pattern.compile("[A-Za-z_][A-Za-z0-9_]{0,59}");
    private static final int MAX_LIMIT = 100;
    private static final int DEFAULT_MONTHS = 12;
    private static final int DEFAULT_ROWS = 10;
    private static final String NO_VALUE = "(none)";

    private final BuilderRepository repo;
    private final WidgetService widgets;
    private final WidgetCatalog catalog;

    public BuilderService(BuilderRepository repo, WidgetService widgets, WidgetCatalog catalog) {
        this.repo = repo;
        this.widgets = widgets;
        this.catalog = catalog;
    }

    @Transactional(readOnly = true)
    public BuilderOptions options() {
        return new BuilderOptions(
                repo.sources().stream().map(s -> new BuilderOptions.Source(s.code(), s.label(), s.entity(),
                        BuilderOptions.synonyms(s.synonyms()), repo.fields(s.code()))).toList(),
                repo.aggregates().stream().map(a -> new BuilderOptions.Aggregate(a.code(), a.label(), a.needsField(),
                        additive(a))).toList(),
                catalog.visuals().stream().filter(v -> !v.needsStatusBands()).toList());
    }

    private static boolean additive(BuilderRepository.AggregateRow a) {
        return "COUNT".equals(a.sqlFunction()) || "SUM".equals(a.sqlFunction());
    }

    /** The values a filter on this field can take. */
    @Transactional(readOnly = true)
    public List<String> values(String sourceCode, String field) {
        BuilderRepository.SourceRow source = source(sourceCode);
        BuilderOptions.Field f = field(source, field, "dimension");
        return repo.distinctValues(identifier(source.viewName()), identifier(f.name()));
    }

    @Transactional(readOnly = true)
    public Preview preview(WidgetSpec spec) {
        BuiltWidget b = build(spec);
        WidgetData data = widgets.run(b.dataKind(), b.dataQuery(), b.valueFormat(), b.tableColumns(), b.rowLink(),
                List.of(), new org.springframework.jdbc.core.namedparam.MapSqlParameterSource());
        return new Preview(data, b.dataKind(), b.dataQuery());
    }

    @Transactional(readOnly = true)
    public List<CustomWidget> list() {
        return repo.customWidgets();
    }

    public CustomWidget create(CustomWidget w) {
        BuiltWidget b = build(w.spec());
        String id = newId(w.title());
        repo.insert(id, w, b);
        return repo.customWidget(id).orElseThrow();
    }

    public CustomWidget update(String id, CustomWidget w) {
        existing(id);
        repo.update(id, w, build(w.spec()));
        return repo.customWidget(id).orElseThrow();
    }

    public void delete(String id) {
        existing(id);
        repo.delete(id);
    }

    /** A Liquibase changeset that adds the widget to another environment's database, switched off. */
    @Transactional(readOnly = true)
    public String changeset(String id) {
        CustomWidget w = existing(id);
        BuiltWidget b = build(w.spec());
        WidgetSpec s = w.spec();
        StringBuilder sql = new StringBuilder();
        sql.append("--liquibase formatted sql\n\n");
        sql.append("--changeset omega-insights:widget-").append(id).append('\n');
        sql.append("--comment: Custom widget ").append(w.title().replaceAll("[\\r\\n]", " "))
                .append(", made with the widget builder. It ships switched off; release it with\n");
        sql.append("-- UPDATE ui_widget SET enabled = 1 WHERE widget_id = ").append(literal(id)).append(";\n");
        if (!b.tableColumns().isEmpty()) {
            sql.append("INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key) VALUES (")
                    .append(literal(id)).append(", ").append(literal("Custom widget: " + w.title())).append(", ")
                    .append(literal(b.rowLink() == null ? null : b.rowLink().view())).append(", ")
                    .append(literal(b.rowLink() == null ? null : b.rowLink().key())).append(");\n\n");
            sql.append("INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, link_view, link_key) VALUES\n");
            List<String> rows = new ArrayList<>();
            for (int i = 0; i < b.tableColumns().size(); i++) {
                ColumnSpec c = b.tableColumns().get(i);
                rows.add("    (" + literal(id) + ", " + (i + 1) + ", " + literal(c.key()) + ", " + literal(c.header())
                        + ", " + literal(c.format()) + ", " + literal(c.link() == null ? null : c.link().view())
                        + ", " + literal(c.link() == null ? null : c.link().key()) + ")");
            }
            sql.append(String.join(",\n", rows)).append(";\n\n");
        }
        sql.append("""
                INSERT INTO ui_widget (widget_id, entity_code, sort_order, title, description, visual, value_format,
                                    default_w, default_h, min_w, min_h, data_query, table_column_set,
                                    detail_title, detail_column_set, detail_query, enabled)
                SELECT\s""");
        sql.append(String.join(", ", literal(id), literal(b.entity()),
                "COALESCE(MAX(sort_order), 0) + 10", literal(w.title()), literal(w.description()), literal(b.visual()),
                literal(b.valueFormat()), String.valueOf(b.defaultW()), String.valueOf(b.defaultH()),
                String.valueOf(b.minW()), String.valueOf(b.minH())));
        sql.append(",\n    ").append(literal(b.dataQuery()));
        sql.append(",\n    ").append(literal(b.tableColumns().isEmpty() ? null : id)).append(", ")
                .append(literal(b.detailTitle())).append(", ").append(literal(b.detailColumnSet()));
        sql.append(",\n    ").append(literal(b.detailQuery())).append(",\n    0\n");
        sql.append("FROM ui_widget WHERE entity_code = ").append(literal(b.entity())).append(";\n\n");
        sql.append("""
                INSERT INTO ui_widget_builder_spec (widget_id, source_code, aggregate_code, measure_field, group_field,
                                                 date_field, filter_field, filter_value, table_columns, sort_field,
                                                 sort_desc, row_limit)
                VALUES (""");
        sql.append(String.join(", ", literal(id), literal(s.source()), literal(s.aggregate()),
                literal(s.measureField()), literal(s.groupField()), literal(s.dateField()), literal(s.filterField()),
                literal(s.filterValue()),
                literal(s.tableColumns() == null || s.tableColumns().isEmpty() ? null : String.join(",", s.tableColumns())),
                literal(s.sortField()), s.sortDesc() == null || s.sortDesc() ? "1" : "0",
                s.limit() == null ? "NULL" : String.valueOf(s.limit()))).append(");\n\n");
        sql.append("--rollback DELETE FROM app_dashboard_widget WHERE widget_id = ").append(literal(id)).append(";\n");
        sql.append("--rollback DELETE FROM ui_widget_builder_spec WHERE widget_id = ").append(literal(id)).append(";\n");
        sql.append("--rollback DELETE FROM ui_widget WHERE widget_id = ").append(literal(id)).append(";\n");
        if (!b.tableColumns().isEmpty()) {
            sql.append("--rollback DELETE FROM ui_column_set_column WHERE column_set_id = ").append(literal(id)).append(";\n");
            sql.append("--rollback DELETE FROM ui_column_set WHERE column_set_id = ").append(literal(id)).append(";\n");
        }
        return sql.toString();
    }

    // ---------- writing the SQL ----------

    BuiltWidget build(WidgetSpec spec) {
        if (spec == null) throw bad("The widget has no spec");
        BuilderRepository.SourceRow source = source(spec.source());
        BuilderRepository.VisualRow visual = repo.visuals().stream().filter(v -> v.code().equals(spec.visual()))
                .findFirst().orElseThrow(() -> bad("Unknown visual: " + spec.visual()));
        String view = identifier(source.viewName());

        List<String> where = new ArrayList<>();
        if (notBlank(spec.filterField())) {
            String column = identifier(field(source, spec.filterField(), "dimension").name());
            if (spec.filterValue() == null || !repo.distinctValues(view, column).contains(spec.filterValue())) {
                throw bad("Pick a filter value that exists in " + spec.filterField());
            }
            where.add("CAST(" + column + " AS NVARCHAR(200)) = " + literal(spec.filterValue()));
        }

        String dataKind = visual.dataKind();
        String valueFormat = null;
        String dataQuery;
        List<ColumnSpec> columns = List.of();
        ColumnSpec.Link rowLink = null;
        List<String> detailWhere = new ArrayList<>(where);

        switch (dataKind) {
            case "kpi" -> {
                Measure m = measure(source, spec);
                valueFormat = m.format();
                dataQuery = "SELECT " + m.sql() + ", CONCAT(COUNT(*), " + literal(" " + source.recordNoun())
                        + ") FROM " + view + whereClause(where);
            }
            case "category" -> {
                Measure m = measure(source, spec);
                valueFormat = m.format();
                String group = identifier(field(source, spec.groupField(), "dimension").name());
                String label = "COALESCE(CAST(" + group + " AS NVARCHAR(200)), " + literal(NO_VALUE) + ")";
                dataQuery = "SELECT " + top(spec.limit(), null) + label + " AS label, " + m.sql() + " AS val FROM " + view
                        + whereClause(where) + " GROUP BY " + group + " ORDER BY val DESC, label";
                detailWhere.add("(CAST(:category AS NVARCHAR(200)) IS NULL OR " + label + " = :category)");
            }
            case "series" -> {
                Measure m = measure(source, spec);
                valueFormat = m.format();
                String date = identifier(field(source, spec.dateField(), "date").name());
                List<String> inner = new ArrayList<>(where);
                inner.add(date + " IS NOT NULL");
                // The last months with data, oldest first. The first of the month: the date less its day number.
                String month = "DATEADD(DAY, 1 - DAY(" + date + "), CAST(" + date + " AS DATE))";
                dataQuery = "SELECT " + monthLabel("month_start") + ", val FROM ("
                        + "SELECT " + top(spec.limit(), DEFAULT_MONTHS) + month + " AS month_start, " + m.sql()
                        + " AS val FROM " + view + whereClause(inner) + " GROUP BY " + month
                        + " ORDER BY month_start DESC) months ORDER BY month_start";
            }
            case "table" -> {
                if (spec.tableColumns() == null || spec.tableColumns().isEmpty()) throw bad("Pick the table's columns");
                List<String> names = new ArrayList<>();
                List<String> linkKeys = new ArrayList<>();
                List<ColumnSpec> specs = new ArrayList<>();
                for (String name : spec.tableColumns()) {
                    BuilderOptions.Field f = field(source, name, null);
                    if (names.contains(f.name())) throw bad("Column " + name + " is listed twice");
                    names.add(identifier(f.name()));
                    ColumnSpec.Link link = null;
                    if (f.linkView() != null) {
                        link = new ColumnSpec.Link(f.linkView(), WidgetService.camelCase(f.linkKey()));
                        linkKeys.add(identifier(f.linkKey()));
                    }
                    specs.add(new ColumnSpec(WidgetService.camelCase(f.name()), f.label(), f.format(), link));
                }
                columns = List.copyOf(specs);
                // A click on a row opens its record (customers); linked cells and rows need the id, shown or not.
                if (source.rowLinkView() != null) {
                    rowLink = new ColumnSpec.Link(source.rowLinkView(), WidgetService.camelCase(source.rowLinkKey()));
                    linkKeys.add(identifier(source.rowLinkKey()));
                }
                linkKeys.stream().distinct().filter(k -> !names.contains(k)).forEach(names::add);
                String order = "";
                if (notBlank(spec.sortField())) {
                    order = " ORDER BY " + identifier(field(source, spec.sortField(), null).name())
                            + (spec.sortDesc() == null || spec.sortDesc() ? " DESC" : " ASC");
                }
                dataQuery = "SELECT " + top(spec.limit(), DEFAULT_ROWS) + String.join(", ", names) + " FROM " + view
                        + whereClause(where) + order;
            }
            default -> throw new IllegalStateException("Unknown data kind " + dataKind);
        }

        // Builder widgets have no status bands, and only counts and sums add up to a whole.
        if (!"table".equals(dataKind)) {
            boolean additive = repo.aggregates().stream().filter(a -> a.code().equals(spec.aggregate()))
                    .anyMatch(BuilderService::additive);
            String why = catalog.visual(visual.code()).orElseThrow()
                    .unsuitableFor(dataKind, additive, catalog.partOfWhole(valueFormat), List.of());
            if (why != null) throw bad(why);
        }

        String detailQuery = "SELECT * FROM " + view + whereClause(detailWhere)
                + " ORDER BY " + identifier(source.detailOrder()) + " DESC";
        return new BuiltWidget(source.entity(), visual.code(), dataKind, valueFormat, dataQuery, columns, rowLink,
                source.detailTitle(), source.detailColumnSet(), detailQuery,
                visual.defaultW(), visual.defaultH(), visual.minW(), visual.minH());
    }

    private record Measure(String sql, String format) {}

    private Measure measure(BuilderRepository.SourceRow source, WidgetSpec spec) {
        BuilderRepository.AggregateRow agg = repo.aggregates().stream()
                .filter(a -> a.code().equals(spec.aggregate())).findFirst()
                .orElseThrow(() -> bad("Pick what to calculate"));
        String fn = switch (agg.sqlFunction()) {
            case "COUNT", "SUM", "AVG", "MIN", "MAX" -> agg.sqlFunction();
            default -> throw new IllegalStateException("Unsupported aggregate " + agg.sqlFunction());
        };
        if (!agg.needsField()) return new Measure(fn + "(*)", "number");
        BuilderOptions.Field f = field(source, spec.measureField(), "measure");
        return new Measure(fn + "(" + identifier(f.name()) + ")", f.format());
    }

    private BuilderRepository.SourceRow source(String code) {
        return repo.source(code).orElseThrow(() -> bad("Unknown source: " + code));
    }

    /** A field of the source, optionally of one role (null: any field). */
    private BuilderOptions.Field field(BuilderRepository.SourceRow source, String name, String role) {
        String noun = role == null ? "field" : switch (role) {
            case "dimension" -> "grouping";
            case "measure" -> "amount";
            default -> role;
        };
        if (!notBlank(name)) throw bad("Pick " + (noun.matches("[aeiou].*") ? "an " : "a ") + noun);
        Map<String, BuilderOptions.Field> byName = repo.fields(source.code()).stream()
                .collect(Collectors.toMap(BuilderOptions.Field::name, Function.identity()));
        BuilderOptions.Field f = byName.get(name);
        if (f == null || (role != null && !role.equals(f.role()))) {
            throw bad(name + " is not a " + noun + " of " + source.label());
        }
        return f;
    }

    private CustomWidget existing(String id) {
        return repo.customWidget(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "No custom widget " + id + " (built-in widgets cannot be changed here)"));
    }

    private String newId(String title) {
        String slug = title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (slug.length() > 26) slug = slug.substring(0, 26).replaceAll("-$", "");
        String base = "custom-" + (slug.isEmpty() ? "widget" : slug);
        String id = base;
        for (int n = 2; repo.widgetExists(id); n++) id = base + "-" + n;
        return id;
    }

    private static String whereClause(List<String> conditions) {
        return conditions.isEmpty() ? "" : " WHERE " + String.join(" AND ", conditions);
    }

    /**
     * "TOP n " to follow SELECT, or nothing without a limit. TOP, not LIMIT: SQL Server has no LIMIT, and H2 (in its
     * MSSQLServer mode) takes TOP too.
     */
    private static String top(Integer limit, Integer fallback) {
        Integer n = limit == null ? fallback : limit;
        if (n == null) return "";
        if (n < 1 || n > MAX_LIMIT) throw bad("The limit must be between 1 and " + MAX_LIMIT);
        return "TOP " + n + " ";
    }

    /**
     * A month as "Jan 24", from a date column. Spelled out, because H2 and SQL Server share no date formatting
     * function (SQL Server's FORMAT and DATENAME also depend on the server's language).
     */
    static String monthLabel(String column) {
        StringBuilder sql = new StringBuilder("CONCAT(CASE MONTH(").append(column).append(')');
        String[] names = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
        for (int i = 0; i < 11; i++) sql.append(" WHEN ").append(i + 1).append(" THEN '").append(names[i]).append('\'');
        return sql.append(" ELSE 'Dec' END, ' ', RIGHT(CAST(YEAR(").append(column).append(") AS NVARCHAR(4)), 2))")
                .toString();
    }

    /** Names from the option tables are checked once more before they go into SQL. */
    private static String identifier(String name) {
        if (name == null || !IDENTIFIER.matcher(name).matches()) {
            throw new IllegalStateException("Not a plain SQL identifier: " + name);
        }
        return name;
    }

    static String literal(String value) {
        // N'...': a Unicode (NVARCHAR) literal, so SQL Server keeps every character; H2 reads it as a plain string.
        return value == null ? "NULL" : "N'" + value.replace("'", "''") + "'";
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
