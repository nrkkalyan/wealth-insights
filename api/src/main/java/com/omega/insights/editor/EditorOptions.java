package com.omega.insights.editor;

import java.util.List;

/** The choices the widget editor offers, from the widget_entity, widget_visual and record_view tables. */
public record EditorOptions(List<String> entities, List<Visual> visuals, List<RecordView> recordViews) {

    public record Visual(String code, String label, String dataKind) {}

    /** code: what a link names; entity: what kind of record it opens. */
    public record RecordView(String code, String entity) {}
}
