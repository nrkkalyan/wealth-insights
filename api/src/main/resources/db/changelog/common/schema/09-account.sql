--liquibase formatted sql

--changeset omega-insights:table-account
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_ACCOUNT'
--comment: Customers' accounts. Their totals are in oi_v_account_row, in 14-investment-views.sql
CREATE TABLE oi_account (
    account_id   VARCHAR(20) NOT NULL PRIMARY KEY,
    customer_id  VARCHAR(20) NOT NULL REFERENCES oi_customer (customer_id),
    account_type VARCHAR(40) NOT NULL REFERENCES oi_account_type (code),
    currency     VARCHAR(3)  NOT NULL,
    status       VARCHAR(40) NOT NULL REFERENCES oi_account_status (code),
    opened_date  DATE        NOT NULL
);

CREATE INDEX ix_account_customer ON oi_account (customer_id);

--rollback DROP TABLE oi_account;
