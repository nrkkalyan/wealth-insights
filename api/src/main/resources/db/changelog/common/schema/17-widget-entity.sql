--liquibase formatted sql

--changeset omega-insights:table-widget-entity
--comment: Widget catalog groups (Customer, Account, ...)
CREATE TABLE ui_widget_entity (
    code       NVARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE ui_widget_entity;
