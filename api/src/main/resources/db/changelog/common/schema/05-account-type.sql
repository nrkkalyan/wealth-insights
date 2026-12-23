--liquibase formatted sql

--changeset omega-insights:table-account-type
--comment: Account types; sort_order is the order charts show them in
CREATE TABLE oi_account_type (
    code       NVARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE oi_account_type;
