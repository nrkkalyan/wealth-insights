--liquibase formatted sql

--changeset omega-insights:table-strategy
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'STRATEGY'
--comment: Portfolio strategies; sort_order is the order charts show them in
CREATE TABLE strategy (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE strategy;
