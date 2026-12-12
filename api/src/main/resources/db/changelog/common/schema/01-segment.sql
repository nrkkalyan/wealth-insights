--liquibase formatted sql

--changeset omega-insights:table-segment
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'SEGMENT'
--comment: Customer segments (Retail, Affluent, ...); sort_order is the order charts show them in
CREATE TABLE segment (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE segment;
