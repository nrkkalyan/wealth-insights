--liquibase formatted sql

--changeset omega-insights:schema-reference-tables
--comment: Lookup tables for the coded columns of the investment tables; sort_order is the order charts show them in
CREATE TABLE segment (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

CREATE TABLE risk_profile (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

CREATE TABLE account_type (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

CREATE TABLE account_status (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

CREATE TABLE asset_class (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

CREATE TABLE strategy (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE strategy;
--rollback DROP TABLE asset_class;
--rollback DROP TABLE account_status;
--rollback DROP TABLE account_type;
--rollback DROP TABLE risk_profile;
--rollback DROP TABLE segment;
