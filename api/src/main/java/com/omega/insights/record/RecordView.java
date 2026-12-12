package com.omega.insights.record;

import com.omega.insights.widget.ColumnSpec;
import com.omega.insights.widget.WidgetData;
import java.util.List;
import java.util.Map;

/**
 * One customer or account in full: a header with labelled fields (record holds the values, keyed as the fields
 * say) and sections drawn like widgets.
 */
public record RecordView(String view, String entity, String id, String title, String subtitle,
                         List<ColumnSpec> fields, Map<String, Object> record, List<Section> sections) {

    /** visual: a widget_visual code, telling the page how to draw data. */
    public record Section(String title, String visual, WidgetData data) {}
}
