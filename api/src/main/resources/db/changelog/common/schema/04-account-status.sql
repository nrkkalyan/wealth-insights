--liquibase formatted sql

--changeset omega-insights:table-account-status
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'ACCOUNT_STATUS'
--comment: Account statuses; sort_order is the order charts show them in
CREATE TABLE account_status (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE account_status;
