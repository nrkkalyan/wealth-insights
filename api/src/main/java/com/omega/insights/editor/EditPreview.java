package com.omega.insights.editor;

import com.omega.insights.widget.DetailSet;
import com.omega.insights.widget.WidgetData;
import java.util.List;

/**
 * What a widget being edited would show. Each query is reported on its own: a problem with one does not hide the
 * other's result.
 *
 * @param data           the widget's data, or null when dataError says why not
 * @param dataColumns    the column keys the data query returns (camelCase), for picking table columns
 * @param detail         the first records behind the widget, or null when detailError says why not
 * @param detailColumns  the column keys the records query returns
 * @param detailRowCount how many records the query returned (counting stops at the preview's row cap)
 */
public record EditPreview(WidgetData data, String dataError, List<String> dataColumns,
                          DetailSet detail, String detailError, List<String> detailColumns, int detailRowCount) {}
