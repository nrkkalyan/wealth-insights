--liquibase formatted sql

--changeset omega-insights:data-aum-monthly logicalFilePath:db/changelog/data/aum-monthly.sql
--comment: Total assets under management per month
INSERT INTO oi_aum_monthly (month_start, total_aum) VALUES
    (DATE '2026-01-01', 139637426),
    (DATE '2026-02-01', 139706712),
    (DATE '2026-03-01', 141329524),
    (DATE '2026-04-01', 145749426),
    (DATE '2026-05-01', 148553242),
    (DATE '2026-06-01', 148800048),
    (DATE '2026-07-01', 150932297),
    (DATE '2026-08-01', 150440363),
    (DATE '2026-09-01', 153672830),
    (DATE '2026-10-01', 158378798),
    (DATE '2026-11-01', 160028238),
    (DATE '2026-12-01', 162917578);

--rollback DELETE FROM oi_aum_monthly;
