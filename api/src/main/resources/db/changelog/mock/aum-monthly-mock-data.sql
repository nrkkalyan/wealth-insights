--liquibase formatted sql

--changeset omega-insights:data-aum-monthly logicalFilePath:db/changelog/data/aum-monthly.sql
--comment: Total assets under management per month
INSERT INTO oi_aum_monthly (month_start, total_aum) VALUES
    ('2026-01-01', 139637426),
    ('2026-02-01', 139706712),
    ('2026-03-01', 141329524),
    ('2026-04-01', 145749426),
    ('2026-05-01', 148553242),
    ('2026-06-01', 148800048),
    ('2026-07-01', 150932297),
    ('2026-08-01', 150440363),
    ('2026-09-01', 153672830),
    ('2026-10-01', 158378798),
    ('2026-11-01', 160028238),
    ('2026-12-01', 162917578);

--rollback DELETE FROM oi_aum_monthly;
