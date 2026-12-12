--liquibase formatted sql

--changeset omega-insights:table-widget-entity
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'WIDGET_ENTITY'
--comment: Widget catalog groups (Customer, Account, ...)
CREATE TABLE widget_entity (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE widget_entity;
