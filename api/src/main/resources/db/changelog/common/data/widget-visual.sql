--liquibase formatted sql

--changeset omega-insights:data-widget-visual logicalFilePath:db/changelog/data/widget-visual.sql
--comment: Ways a widget can draw its data, with the label shown in the catalog
INSERT INTO ui_widget_visual (code, label, data_kind, sort_order) VALUES
    ('kpi',   'Number',    'kpi',      10),
    ('bar',   'Bar chart', 'category', 20),
    ('hbar',  'Bar chart', 'category', 30),
    ('donut', 'Donut',     'category', 40),
    ('line',  'Trend',     'series',   50),
    ('table', 'Table',     'table',    60);

--rollback DELETE FROM ui_widget_visual;
