--liquibase formatted sql

--changeset omega-insights:data-widget-visual-more
--comment: More visuals for the data the widgets already have, and when each one suits a widget (see widget_visual). Category: lollipop, pie, waffle, Pareto. Series: area, step. KPI: gauge and bullet, drawn on a scale from the KPI's status bands.
UPDATE ui_widget_visual SET part_of_whole = 1, max_items = 8 WHERE code = 'donut';
UPDATE ui_widget_visual SET part_of_whole = 1 WHERE code = 'treemap';

INSERT INTO ui_widget_visual (code, label, data_kind, sort_order, default_w, default_h, min_w, min_h,
                           part_of_whole, max_items, needs_status_bands) VALUES
    ('gauge',    'Gauge',        'kpi',      12, 3, 5, 3, 4, 0, NULL, 1),
    ('bullet',   'Bullet chart', 'kpi',      14, 4, 4, 3, 3, 0, NULL, 1),
    ('lollipop', 'Lollipop',     'category', 32, 6, 8, 4, 6, 0, NULL, 0),
    ('pie',      'Pie',          'category', 42, 4, 8, 3, 6, 1,  8,    0),
    ('waffle',   'Waffle',       'category', 46, 4, 8, 3, 6, 1,  8,    0),
    ('pareto',   'Pareto',       'category', 48, 6, 8, 4, 6, 1,  NULL, 0),
    ('area',     'Area',         'series',   52, 6, 8, 4, 6, 0, NULL, 0),
    ('step',     'Step',         'series',   54, 6, 8, 4, 6, 0, NULL, 0);

-- A customer holding several sectors counts in each, so these counts do not add up to a total.
UPDATE ui_widget SET additive = 0 WHERE widget_id = 'customers-by-sector';

--rollback UPDATE ui_widget SET additive = TRUE WHERE widget_id = 'customers-by-sector';
--rollback UPDATE app_dashboard_widget SET visual = NULL WHERE visual IN ('gauge', 'bullet', 'lollipop', 'pie', 'waffle', 'pareto', 'area', 'step');
--rollback DELETE FROM ui_widget_visual WHERE code IN ('gauge', 'bullet', 'lollipop', 'pie', 'waffle', 'pareto', 'area', 'step');
--rollback UPDATE ui_widget_visual SET part_of_whole = FALSE, max_items = NULL WHERE code IN ('donut', 'treemap');
