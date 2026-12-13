package com.omega.insights.editor;

import com.omega.insights.widget.VisualOption;
import java.util.List;

/** The choices the widget editor offers, from the widget_entity, widget_visual and record_view tables. */
public record EditorOptions(List<String> entities, List<VisualOption> visuals, List<RecordView> recordViews) {


    /** code: what a link names; entity: what kind of record it opens. */
    public record RecordView(String code, String entity) {}
}
