--liquibase formatted sql

--changeset omega-insights:table-value-format
--comment: How a number or other value is shown (lib/format.ts on the page draws each code), with the name the widget editor shows. Widgets, columns and builder fields refer to it.
CREATE TABLE ui_value_format (
    code       VARCHAR(20) NOT NULL PRIMARY KEY,
    label      VARCHAR(60) NOT NULL,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE ui_value_format;

--changeset omega-insights:value-format-part-of-whole
--comment: Whether values in this format are amounts of something that can be parts of a whole (a donut slice, a point on a gauge's scale). Signed values can be negative, and percentages are not amounts, so they are not. Filled in by common/data/value-format-part-of-whole.sql.
ALTER TABLE ui_value_format ADD COLUMN part_of_whole BOOLEAN DEFAULT TRUE NOT NULL;

--rollback ALTER TABLE ui_value_format DROP COLUMN part_of_whole;
