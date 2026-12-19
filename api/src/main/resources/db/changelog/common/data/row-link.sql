--liquibase formatted sql

--changeset omega-insights:data-row-link logicalFilePath:db/changelog/data/row-link.sql
--comment: Customer tables open the customer view from anywhere on a row. Account tables keep their cell links only.
UPDATE ui_column_set SET row_link_view = 'customer', row_link_key = 'customerId'
 WHERE column_set_id IN ('customer', 'top-customers');
UPDATE ui_widget_source SET row_link_view = 'customer', row_link_key = 'customer_id' WHERE code = 'customers';

--rollback UPDATE ui_widget_source SET row_link_view = NULL, row_link_key = NULL;
--rollback UPDATE ui_column_set SET row_link_view = NULL, row_link_key = NULL;
