--liquibase formatted sql

--changeset omega-insights:table-value-format
--comment: How a number or other value is shown (lib/format.ts on the page draws each code), with the name the widget editor shows. Widgets, columns and builder fields refer to it.
CREATE TABLE value_format (
    code       VARCHAR(20) NOT NULL PRIMARY KEY,
    label      VARCHAR(60) NOT NULL,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE value_format;
