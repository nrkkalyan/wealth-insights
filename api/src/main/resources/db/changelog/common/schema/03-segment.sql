--liquibase formatted sql

--changeset omega-insights:table-segment
--comment: Customer segments (Retail, Affluent, ...); sort_order is the order charts show them in
CREATE TABLE oi_segment (
    code       NVARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE oi_segment;
