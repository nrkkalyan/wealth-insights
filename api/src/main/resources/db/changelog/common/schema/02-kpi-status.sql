--liquibase formatted sql

--changeset omega-insights:table-kpi-status
--comment: The statuses a KPI can show (the page has a colour and icon for each code), with the name the widget editor shows. Status bands refer to it.
CREATE TABLE ui_kpi_status (
    code       NVARCHAR(20) NOT NULL PRIMARY KEY,
    label      NVARCHAR(60) NOT NULL,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE ui_kpi_status;
