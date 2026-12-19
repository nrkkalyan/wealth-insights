--liquibase formatted sql

--changeset omega-insights:data-widget-status-band logicalFilePath:db/changelog/data/widget-status-band.sql
--comment: Status colour and label of the KPI widgets by value
INSERT INTO ui_widget_status_band (widget_id, band_order, from_value, status, label) VALUES
    ('unrealized-pnl',     1, NULL, 'critical', 'Loss'),
    ('unrealized-pnl',     2, 0,    'good',     'Gain'),
    ('concentration-risk', 1, NULL, 'good',     'Within limits'),
    ('concentration-risk', 2, 1,    'warning',  'Review'),
    ('concentration-risk', 3, 11,   'critical', 'Action needed');

--rollback DELETE FROM ui_widget_status_band;
