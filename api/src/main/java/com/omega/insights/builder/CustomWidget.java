package com.omega.insights.builder;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A custom widget as the builder edits it: what the catalog shows, and how it is built. */
public record CustomWidget(
        String id,
        @NotBlank @Size(max = 100) String title,
        @NotBlank @Size(max = 300) String description,
        boolean enabled,
        @NotNull @Valid WidgetSpec spec) {}
