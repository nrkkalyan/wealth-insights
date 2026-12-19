--liquibase formatted sql

--changeset omega-insights:data-account-type logicalFilePath:db/changelog/data/account-type.sql
--comment: Account types
INSERT INTO oi_account_type (code, sort_order) VALUES
    ('Individual', 10),
    ('Joint', 20),
    ('Pension', 30),
    ('Corporate', 40),
    ('Trust', 50);

--rollback DELETE FROM oi_account_type;
