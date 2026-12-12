--liquibase formatted sql

--changeset omega-insights:table-account-type
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'ACCOUNT_TYPE'
--comment: Account types; sort_order is the order charts show them in
CREATE TABLE account_type (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE account_type;
