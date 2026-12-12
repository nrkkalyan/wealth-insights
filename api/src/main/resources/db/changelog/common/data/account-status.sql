--liquibase formatted sql

--changeset omega-insights:data-account-status logicalFilePath:db/changelog/data/account-status.sql
--comment: Account statuses
INSERT INTO account_status (code, sort_order) VALUES
    ('Active', 10),
    ('Dormant', 20),
    ('Closed', 30);

--rollback DELETE FROM account_status;
