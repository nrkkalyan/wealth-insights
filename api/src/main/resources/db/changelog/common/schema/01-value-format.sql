--liquibase formatted sql

--changeset omega-insights:table-value-format
--comment: How a number or other value is shown (lib/format.ts on the page draws each code), with the name the widget editor shows. Widgets, columns and builder fields refer to it. part_of_whole: values in this format are amounts that can be parts of a whole (a donut slice, a point on a gauge's scale); signed values can be negative and percentages are not amounts, so they are not.
CREATE TABLE ui_value_format (
    code       NVARCHAR(20) NOT NULL PRIMARY KEY,
    label      NVARCHAR(60) NOT NULL,
    sort_order    INT          NOT NULL,
    part_of_whole BIT          DEFAULT 1 NOT NULL
);

--rollback DROP TABLE ui_value_format;

