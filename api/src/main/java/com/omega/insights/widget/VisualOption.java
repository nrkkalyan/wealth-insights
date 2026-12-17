package com.omega.insights.widget;

import java.util.List;

/**
 * A row of widget_visual: a way to draw a widget's data, and when it suits a widget.
 *
 * @param dataKind         the data it draws: kpi, category, series or table
 * @param partOfWhole      draws shares of a total: the widget's values must add up and be positive
 * @param maxItems         most categories it can draw (each needs its own colour), or null for any number
 * @param needsStatusBands draws a scale from the KPI's status bands
 */
public record VisualOption(String code, String label, String dataKind, boolean partOfWhole, Integer maxItems,
                           boolean needsStatusBands) {

    /**
     * Why this visual does not suit a widget, or null when it does. Only what the widget's definition tells is
     * checked here; the page also leaves out visuals its current data does not fit (too many categories, values of
     * zero or below).
     *
     * @param formatPartOfWhole the widget's value format can be parts of a whole (value_format.part_of_whole): not
     *                          signed, not a percentage; see {@link WidgetCatalog#partOfWhole(String)}
     */
    public String unsuitableFor(String widgetDataKind, boolean additive, boolean formatPartOfWhole,
                                List<StatusBand> bands) {
        if (!dataKind.equals(widgetDataKind)) {
            return label + " draws " + dataKind + " data; this widget has " + widgetDataKind + " data";
        }
        if (partOfWhole && (!additive || !formatPartOfWhole)) {
            return label + " shows parts of a whole, and this widget's values do not add up to one";
        }
        if (needsStatusBands && (bands.size() < 2 || !formatPartOfWhole)) {
            return label + " draws its scale from status bands: it needs at least two, and values that cannot be "
                    + "negative";
        }
        return null;
    }
}
