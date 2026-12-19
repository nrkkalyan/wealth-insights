--liquibase formatted sql

--changeset omega-insights:data-segment logicalFilePath:db/changelog/data/segment.sql
--comment: Customer wealth segments, smallest to largest
INSERT INTO oi_segment (code, sort_order) VALUES
    ('Retail', 10),
    ('Affluent', 20),
    ('HNW', 30),
    ('UHNW', 40);

--rollback DELETE FROM oi_segment;
