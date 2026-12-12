--liquibase formatted sql

--changeset omega-insights:table-account
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'ACCOUNT'
--comment: Customers' accounts. Their totals are in v_account_row, in 14-investment-views.sql
CREATE TABLE account (
    account_id   VARCHAR(20) NOT NULL PRIMARY KEY,
    customer_id  VARCHAR(20) NOT NULL REFERENCES customer (customer_id),
    account_type VARCHAR(40) NOT NULL REFERENCES account_type (code),
    currency     VARCHAR(3)  NOT NULL,
    status       VARCHAR(40) NOT NULL REFERENCES account_status (code),
    opened_date  DATE        NOT NULL
);

CREATE INDEX ix_account_customer ON account (customer_id);

--rollback DROP TABLE account;
