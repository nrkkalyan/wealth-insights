package com.omega.insights.editor;

import com.omega.insights.widget.ColumnSpec;
import com.omega.insights.widget.StatusBand;
import com.omega.insights.widget.WidgetSize;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Everything that defines a widget, as the widget editor shows and saves it.
 *
 * @param id            the widget's id; read only (the path names the widget to save)
 * @param custom        true for widgets made with the widget builder, which are changed there instead; read only
 * @param valueFormat   how kpi, category and series values are shown; null for tables
 * @param dataQuery     what the widget shows; the result's shape depends on the visual's data kind (see WidgetSpec)
 * @param tableColumns  the columns of a table widget; empty for other visuals
 * @param tableRowLink  the record view a click on a row of a table widget opens, or null
 * @param statusBands   status colour and label by value, for KPI widgets; empty for other visuals
 * @param additive      the category values add up to a total, so part-of-whole visuals suit the widget (null: yes)
 * @param detailQuery   the records behind the widget; :category is the clicked chart category, or null
 * @param detailColumns the columns of the records table
 * @param detailRowLink the record view a click on a records row opens, or null
 */
public record WidgetEdit(
        String id,
        Boolean custom,
        @NotBlank @Size(max = 100) String title,
        @NotBlank @Size(max = 300) String description,
        @NotBlank String entity,
        @NotBlank String visual,
        String valueFormat,
        @NotNull WidgetSize size,
        @NotBlank @Size(max = 4000) String dataQuery,
        List<ColumnSpec> tableColumns,
        ColumnSpec.Link tableRowLink,
        List<StatusBand> statusBands,
        Boolean additive,
        @NotBlank @Size(max = 100) String detailTitle,
        @NotBlank @Size(max = 4000) String detailQuery,
        List<ColumnSpec> detailColumns,
        ColumnSpec.Link detailRowLink) {

    public WidgetEdit {
        tableColumns = tableColumns == null ? List.of() : List.copyOf(tableColumns);
        statusBands = statusBands == null ? List.of() : List.copyOf(statusBands);
        additive = additive == null || additive;
        detailColumns = detailColumns == null ? List.of() : List.copyOf(detailColumns);
    }
}
