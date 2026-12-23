--liquibase formatted sql

--changeset omega-insights:data-strategy
--comment: Portfolio investment strategies
INSERT INTO oi_strategy (code, sort_order) VALUES
    ('Income', 10),
    ('Balanced', 20),
    ('Growth', 30),
    ('ESG', 40),
    ('Index Tracker', 50);

--rollback DELETE FROM oi_strategy;
