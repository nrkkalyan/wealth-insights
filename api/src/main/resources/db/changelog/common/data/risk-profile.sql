--liquibase formatted sql

--changeset omega-insights:data-risk-profile logicalFilePath:db/changelog/data/risk-profile.sql
--comment: Customer risk profiles, most cautious first
INSERT INTO risk_profile (code, sort_order) VALUES
    ('Conservative', 10),
    ('Moderate', 20),
    ('Balanced', 30),
    ('Growth', 40),
    ('Aggressive', 50);

--rollback DELETE FROM risk_profile;
