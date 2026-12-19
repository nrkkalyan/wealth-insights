--liquibase formatted sql

--changeset omega-insights:data-widget-entity logicalFilePath:db/changelog/data/widget-entity.sql
--comment: Groups of the widget catalog, in the order they are listed
INSERT INTO ui_widget_entity (code, sort_order) VALUES
    ('Customer', 10),
    ('Account', 20),
    ('Portfolio', 30),
    ('Holdings', 40),
    ('Instrument', 50);

--rollback DELETE FROM ui_widget_entity;
