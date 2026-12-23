--liquibase formatted sql

--changeset omega-insights:table-widget-visual
--comment: Visuals a widget can be drawn as. data_kind is the shape of the data a visual draws: kpi, category, series or table. default_w/h and min_w/h are the size of a new widget of that visual, in grid units. When a visual suits a widget, beyond drawing the same data kind: part_of_whole draws shares of a total (the widget's values must add up, and be positive); max_items draws at most this many categories (each needs its own colour); needs_status_bands draws a scale from the KPI's status bands (at least two, and values that cannot be negative).
CREATE TABLE ui_widget_visual (
    code       NVARCHAR(20) NOT NULL PRIMARY KEY,
    label      NVARCHAR(40) NOT NULL,
    data_kind  NVARCHAR(20) NOT NULL CHECK (data_kind IN ('kpi', 'category', 'series', 'table')),
    sort_order INT         NOT NULL,
    default_w  INT         DEFAULT 4 NOT NULL,
    default_h  INT         DEFAULT 8 NOT NULL,
    min_w      INT         DEFAULT 3 NOT NULL,
    min_h      INT         DEFAULT 6 NOT NULL,
    part_of_whole      BIT DEFAULT 0 NOT NULL,
    max_items          INT,
    needs_status_bands BIT DEFAULT 0 NOT NULL
);

--rollback DROP TABLE ui_widget_visual;

