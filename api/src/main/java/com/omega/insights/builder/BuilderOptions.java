package com.omega.insights.builder;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.omega.insights.widget.VisualOption;
import java.util.Arrays;
import java.util.List;

/** What the widget builder offers, from the widget_source, widget_source_field, widget_aggregate and widget_visual tables. */
/** visuals: those the builder can make (not the ones that need status bands), with when each suits a widget. */
public record BuilderOptions(List<Source> sources, List<Aggregate> aggregates, List<VisualOption> visuals) {

    /** synonyms: other words for the source, besides its label (widget_source.synonyms), for the chat. */
    public record Source(String code, String label, String entity, List<String> synonyms, List<Field> fields) {}

    /**
     * role: dimension, measure, date or attribute. linkView and linkKey: as a table column, the field opens that
     * record view with the value of column linkKey. synonyms: other words for it, besides its label, for the chat.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Field(String name, String label, String role, String format, String linkView, String linkKey,
                        List<String> synonyms) {}

    /** The words of a synonyms column: comma-separated, trimmed, none empty. */
    public static List<String> synonyms(String column) {
        if (column == null || column.isBlank()) return List.of();
        return Arrays.stream(column.split(",")).map(String::trim).filter(w -> !w.isEmpty()).toList();
    }

    /** additive: its results add up to a total (count, sum), so part-of-whole visuals suit it. */
    public record Aggregate(String code, String label, boolean needsField, boolean additive) {}
}
