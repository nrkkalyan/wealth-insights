--liquibase formatted sql

--changeset omega-insights:data-widget-builder-holding-sector logicalFilePath:db/changelog/data/widget-builder-holding-sector.sql
--comment: The widget builder offers the instrument's sector on holdings: to group by, filter on, or show as a column.
INSERT INTO ui_widget_source_field (source_code, column_name, label, field_role, value_format, sort_order) VALUES
    ('holdings', 'sector', 'Sector', 'dimension', NULL, 65);

--rollback DELETE FROM ui_widget_source_field WHERE source_code = 'holdings' AND column_name = 'sector';
