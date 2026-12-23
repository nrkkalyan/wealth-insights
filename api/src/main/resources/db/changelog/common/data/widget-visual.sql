--liquibase formatted sql

--changeset omega-insights:data-widget-visual
--comment: Ways a widget can draw its data, with the label shown in the catalog, the size of a new widget, and when each suits a widget (see ui_widget_visual). Gauge and bullet draw a KPI on a scale from its status bands; treemap draws tiles whose area is the value (values of zero or below are not drawn).
INSERT INTO ui_widget_visual (code, label, data_kind, sort_order, default_w, default_h, min_w, min_h, part_of_whole, max_items, needs_status_bands) VALUES
    ('kpi',      'Number',          'kpi',      10, 3, 4, 2, 3, 0, NULL, 0),
    ('gauge',    'Gauge',           'kpi',      12, 3, 5, 3, 4, 0, NULL, 1),
    ('bullet',   'Bullet chart',    'kpi',      14, 4, 4, 3, 3, 0, NULL, 1),
    ('bar',      'Bar chart',       'category', 20, 4, 8, 3, 6, 0, NULL, 0),
    ('hbar',     'Horizontal bars', 'category', 30, 4, 8, 3, 6, 0, NULL, 0),
    ('lollipop', 'Lollipop',        'category', 32, 6, 8, 4, 6, 0, NULL, 0),
    ('donut',    'Donut',           'category', 40, 4, 8, 3, 6, 1, 8,    0),
    ('pie',      'Pie',             'category', 42, 4, 8, 3, 6, 1, 8,    0),
    ('treemap',  'Treemap',         'category', 45, 6, 8, 4, 6, 1, NULL, 0),
    ('waffle',   'Waffle',          'category', 46, 4, 8, 3, 6, 1, 8,    0),
    ('pareto',   'Pareto',          'category', 48, 6, 8, 4, 6, 1, NULL, 0),
    ('line',     'Trend',           'series',   50, 6, 8, 4, 6, 0, NULL, 0),
    ('area',     'Area',            'series',   52, 6, 8, 4, 6, 0, NULL, 0),
    ('step',     'Step',            'series',   54, 6, 8, 4, 6, 0, NULL, 0),
    ('table',    'Table',           'table',    60, 6, 8, 4, 6, 0, NULL, 0);

--rollback DELETE FROM ui_widget_visual;
