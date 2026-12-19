--liquibase formatted sql

--changeset omega-insights:data-row-link-account logicalFilePath:db/changelog/data/row-link-account.sql
--comment: Account tables open the account view from anywhere on a row; their customer cells still link to the customer.
UPDATE ui_column_set SET row_link_view = 'account', row_link_key = 'accountId'
 WHERE column_set_id IN ('account', 'recent-accounts', 'customer-accounts');
UPDATE ui_widget_source SET row_link_view = 'account', row_link_key = 'account_id' WHERE code = 'accounts';

--rollback UPDATE ui_widget_source SET row_link_view = NULL, row_link_key = NULL WHERE code = 'accounts';
--rollback UPDATE ui_column_set SET row_link_view = NULL, row_link_key = NULL WHERE column_set_id IN ('account', 'recent-accounts', 'customer-accounts');
