package com.omega.insights.widget;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * A table column, from ui_column_set_column. format is one of: currency, signedCurrency, number, percent, signedPercent,
 * text, date. link, when set, makes the cell open a record view (customer, account) with the row's link.key value.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ColumnSpec(String key, String header, String format, Link link) {

    public ColumnSpec(String key, String header, String format) {
        this(key, header, format, null);
    }

    /** view: a record_view code; key: the row key holding the record's id. */
    public record Link(String view, String key) {}

    /** A link, or null when view is null. */
    public static Link link(String view, String key) {
        return view == null ? null : new Link(view, key);
    }
}
