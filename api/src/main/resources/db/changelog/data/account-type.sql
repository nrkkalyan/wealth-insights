--liquibase formatted sql

--changeset omega-insights:data-account-type
--comment: Account types
INSERT INTO account_type (code, sort_order) VALUES
    ('Individual', 10),
    ('Joint', 20),
    ('Pension', 30),
    ('Corporate', 40),
    ('Trust', 50);

--rollback DELETE FROM account_type;
