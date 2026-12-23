--liquibase formatted sql

--changeset omega-insights:table-account
--comment: Customers' accounts. Their totals are in oi_v_account_row, in 16-investment-views.sql
CREATE TABLE oi_account (
    account_id   NVARCHAR(20) NOT NULL PRIMARY KEY,
    customer_id  NVARCHAR(20) NOT NULL REFERENCES oi_customer (customer_id),
    account_type NVARCHAR(40) NOT NULL REFERENCES oi_account_type (code),
    currency     NVARCHAR(3)  NOT NULL,
    status       NVARCHAR(40) NOT NULL REFERENCES oi_account_status (code),
    opened_date  DATE        NOT NULL
);

CREATE INDEX ix_account_customer ON oi_account (customer_id);

--rollback DROP TABLE oi_account;
