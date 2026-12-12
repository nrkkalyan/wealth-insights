--liquibase formatted sql

--changeset omega-insights:schema-row-link
--comment: A table whose rows are records of one kind (customers) can open that record view when a row is clicked. row_link_key is the row key holding the id (camelCase for column sets, a column name for builder sources).
ALTER TABLE column_set ADD COLUMN row_link_view VARCHAR(40) REFERENCES record_view (code);
ALTER TABLE column_set ADD COLUMN row_link_key VARCHAR(60);
ALTER TABLE widget_source ADD COLUMN row_link_view VARCHAR(40) REFERENCES record_view (code);
ALTER TABLE widget_source ADD COLUMN row_link_key VARCHAR(60);

--rollback ALTER TABLE widget_source DROP COLUMN row_link_key;
--rollback ALTER TABLE widget_source DROP COLUMN row_link_view;
--rollback ALTER TABLE column_set DROP COLUMN row_link_key;
--rollback ALTER TABLE column_set DROP COLUMN row_link_view;
