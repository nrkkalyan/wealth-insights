package com.omega.insights.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** A user's dashboard: which widgets are on it, and where each one sits in the 12-column grid. */
public record Dashboard(@NotNull List<@Valid WidgetInstance> widgets, @NotNull List<@Valid GridItem> layout) {

    /** visual: how this user shows the widget ("Show as"); null shows the widget's own visual. */
    public record WidgetInstance(@NotBlank String instanceId, @NotBlank String widgetId, @Size(max = 20) String visual) {
        public WidgetInstance(String instanceId, String widgetId) {
            this(instanceId, widgetId, null);
        }
    }

    /** i is the widget's instanceId. */
    public record GridItem(@NotBlank String i, @Min(0) @Max(11) int x, @Min(0) int y, @Min(1) @Max(12) int w,
                           @Min(1) int h) {}
}
