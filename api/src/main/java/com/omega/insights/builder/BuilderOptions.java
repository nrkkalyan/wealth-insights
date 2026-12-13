package com.omega.insights.builder;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.omega.insights.widget.VisualOption;
import java.util.List;

/** What the widget builder offers, from the widget_source, widget_source_field, widget_aggregate and widget_visual tables. */
/** visuals: those the builder can make (not the ones that need status bands), with when each suits a widget. */
public record BuilderOptions(List<Source> sources, List<Aggregate> aggregates, List<VisualOption> visuals) {

    public record Source(String code, String label, String entity, List<Field> fields) {}

    /**
     * role: dimension, measure, date or attribute. linkView and linkKey: as a table column, the field opens that
     * record view with the value of column linkKey.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Field(String name, String label, String role, String format, String linkView, String linkKey) {}

    /** additive: its results add up to a total (count, sum), so part-of-whole visuals suit it. */
    public record Aggregate(String code, String label, boolean needsField, boolean additive) {}
}
