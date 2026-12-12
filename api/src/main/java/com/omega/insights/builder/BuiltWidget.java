package com.omega.insights.builder;

import com.omega.insights.widget.ColumnSpec;
import java.util.List;

/** The widget row the builder writes from a {@link WidgetSpec}: the SQL and the settings that go with it. */
record BuiltWidget(
        String entity,
        String visual,
        String dataKind,
        String valueFormat,
        String dataQuery,
        List<ColumnSpec> tableColumns,
        ColumnSpec.Link rowLink,
        String detailTitle,
        String detailColumnSet,
        String detailQuery,
        int defaultW,
        int defaultH,
        int minW,
        int minH) {}
