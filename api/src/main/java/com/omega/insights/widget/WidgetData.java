package com.omega.insights.widget;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.util.List;
import java.util.Map;

/** What a widget draws. Serialized with a "kind" discriminator: kpi, category, series or table. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "kind")
@JsonSubTypes({
    @JsonSubTypes.Type(value = WidgetData.Kpi.class, name = "kpi"),
    @JsonSubTypes.Type(value = WidgetData.Category.class, name = "category"),
    @JsonSubTypes.Type(value = WidgetData.Series.class, name = "series"),
    @JsonSubTypes.Type(value = WidgetData.Table.class, name = "table"),
})
public sealed interface WidgetData {

    record Item(String label, long value) {}

    /** status: good, warning or critical. bands: the KPI's status bands (null when it has none), for scales. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Kpi(long value, String format, String caption, String status, String statusLabel, List<StatusBand> bands)
            implements WidgetData {
        public Kpi(long value, String format, String caption) {
            this(value, format, caption, null, null, null);
        }
    }

    record Category(List<Item> items, String format) implements WidgetData {}

    record Series(List<Item> points, String format) implements WidgetData {}

    /** rowLink: when set, a click anywhere on a row opens that record view (customer tables). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Table(List<ColumnSpec> columns, List<Map<String, Object>> rows, ColumnSpec.Link rowLink)
            implements WidgetData {
        public Table(List<ColumnSpec> columns, List<Map<String, Object>> rows) {
            this(columns, rows, null);
        }
    }
}
