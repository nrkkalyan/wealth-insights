--liquibase formatted sql

--changeset omega-insights:table-widget-entity
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'UI_WIDGET_ENTITY'
--comment: Widget catalog groups (Customer, Account, ...)
CREATE TABLE ui_widget_entity (
    code       NVARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE ui_widget_entity;
