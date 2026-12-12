--liquibase formatted sql

--changeset omega-insights:data-widget-entity
--comment: Groups of the widget catalog, in the order they are listed
INSERT INTO widget_entity (code, sort_order) VALUES
    ('Customer', 10),
    ('Account', 20),
    ('Portfolio', 30),
    ('Holdings', 40),
    ('Instrument', 50);

--rollback DELETE FROM widget_entity;
