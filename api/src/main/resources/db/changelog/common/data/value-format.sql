--liquibase formatted sql

--changeset omega-insights:data-value-format
--comment: The value formats, in the order the widget editor lists them
INSERT INTO ui_value_format (code, label, sort_order) VALUES
    ('currency',       'Currency',            10),
    ('signedCurrency', 'Currency, with sign', 20),
    ('number',         'Number',              30),
    ('percent',        'Percent',             40),
    ('signedPercent',  'Percent, with sign',  50),
    ('text',           'Text',                60),
    ('date',           'Date',                70);

--rollback DELETE FROM ui_value_format;
