package com.omega.insights.builder;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** What the widget builder offers, from the widget_source, widget_source_field, widget_aggregate and widget_visual tables. */
public record BuilderOptions(List<Source> sources, List<Aggregate> aggregates, List<Visual> visuals) {

    public record Source(String code, String label, String entity, List<Field> fields) {}

    /**
     * role: dimension, measure, date or attribute. linkView and linkKey: as a table column, the field opens that
     * record view with the value of column linkKey.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Field(String name, String label, String role, String format, String linkView, String linkKey) {}

    public record Aggregate(String code, String label, boolean needsField) {}

    public record Visual(String code, String label, String dataKind) {}
}
