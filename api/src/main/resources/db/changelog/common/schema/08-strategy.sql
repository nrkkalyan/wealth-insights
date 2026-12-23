--liquibase formatted sql

--changeset omega-insights:table-strategy
--comment: Portfolio strategies; sort_order is the order charts show them in
CREATE TABLE oi_strategy (
    code       NVARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE oi_strategy;
