--liquibase formatted sql

--changeset omega-insights:data-widget-visual-treemap
--comment: Treemap: a category visual like bars and donut (label, value per row), drawn as tiles whose area is the value. Any category widget can use it (widget editor, widget builder); values of zero or below are not drawn.
INSERT INTO ui_widget_visual (code, label, data_kind, sort_order, default_w, default_h, min_w, min_h) VALUES
    ('treemap', 'Treemap', 'category', 45, 6, 8, 4, 6);

--rollback DELETE FROM ui_widget_visual WHERE code = 'treemap';
