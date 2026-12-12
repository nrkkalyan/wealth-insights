--liquibase formatted sql

--changeset omega-insights:data-app-setting logicalFilePath:db/changelog/data/app-setting.sql
--comment: Application settings; public_value TRUE ones are sent to the web page
INSERT INTO app_setting (setting_key, setting_value, public_value, description) VALUES
    ('app.name',                 'Omega Insights', TRUE,  'Name shown in the header and the browser tab'),
    ('app.data-note',            'Sample data',    TRUE,  'Note on where the data comes from, shown above the dashboard'),
    ('display.locale',           'en-US',          TRUE,  'Locale for number and currency formatting'),
    ('display.currency',         'USD',            TRUE,  'Reporting currency of all amounts'),
    ('risk.concentration-limit', '0.5',            FALSE, 'A portfolio is flagged when one position is more than this share of its value');

--rollback DELETE FROM app_setting;
