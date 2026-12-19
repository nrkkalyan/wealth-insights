--liquibase formatted sql

--changeset omega-insights:data-asset-class logicalFilePath:db/changelog/data/asset-class.sql
--comment: Instrument asset classes
INSERT INTO oi_asset_class (code, sort_order) VALUES
    ('Equity', 10),
    ('Fixed Income', 20),
    ('Fund / ETF', 30),
    ('Alternatives', 40),
    ('Cash', 50);

--rollback DELETE FROM oi_asset_class;
