package com.omega.insights.widget;

import com.fasterxml.jackson.annotation.JsonInclude;

/** A table column, from column_set_column. format is one of: currency, signedCurrency, number, percent, signedPercent, text, date. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ColumnSpec(String key, String header, String format) {}
