--liquibase formatted sql

--changeset omega-insights:schema-widget-enabled
--comment: A widget can be switched off. Disabled widgets are hidden from the catalog and from dashboards (their place on a dashboard is kept), and their data endpoints answer 404.
ALTER TABLE widget ADD COLUMN enabled BOOLEAN DEFAULT TRUE NOT NULL;

--rollback ALTER TABLE widget DROP COLUMN enabled;
