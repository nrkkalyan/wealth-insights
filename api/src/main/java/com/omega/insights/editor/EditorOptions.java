package com.omega.insights.editor;

import com.omega.insights.widget.VisualOption;
import java.util.List;

/**
 * The choices the widget editor offers, from the widget_entity, widget_visual, record_view, value_format and
 * kpi_status tables.
 */
public record EditorOptions(List<String> entities, List<VisualOption> visuals, List<RecordView> recordViews,
                            List<Format> formats, List<Choice> statuses) {

    /** A code the editor stores, and the name it shows for it. */
    public record Choice(String code, String label) {}

    /**
     * A value format (value_format). partOfWhole: its values can be parts of a whole (not signed, not a percentage),
     * so part-of-whole visuals and scales may suit a widget in it.
     */
    public record Format(String code, String label, boolean partOfWhole) {}

    /** code: what a link names; entity: what kind of record it opens. */
    public record RecordView(String code, String entity) {}
}
