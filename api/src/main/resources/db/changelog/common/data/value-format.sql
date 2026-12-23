--liquibase formatted sql

--changeset omega-insights:data-value-format
--comment: The value formats, in the order the widget editor lists them. part_of_whole = 0: signed values can be negative and percentages are not amounts, so neither can be parts of a whole.
INSERT INTO ui_value_format (code, label, sort_order, part_of_whole) VALUES
    ('currency',       'Currency',            10, 1),
    ('signedCurrency', 'Currency, with sign', 20, 0),
    ('number',         'Number',              30, 1),
    ('percent',        'Percent',             40, 0),
    ('signedPercent',  'Percent, with sign',  50, 0),
    ('text',           'Text',                60, 1),
    ('date',           'Date',                70, 1);

--rollback DELETE FROM ui_value_format;
