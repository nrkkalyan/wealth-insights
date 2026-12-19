--liquibase formatted sql

--changeset omega-insights:data-kpi-status
--comment: The KPI statuses, in the order the widget editor lists them
INSERT INTO ui_kpi_status (code, label, sort_order) VALUES
    ('good',     'Good',     10),
    ('warning',  'Warning',  20),
    ('critical', 'Critical', 30);

--rollback DELETE FROM ui_kpi_status;
