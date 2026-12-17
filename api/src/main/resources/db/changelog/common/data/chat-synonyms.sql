--liquibase formatted sql

--changeset omega-insights:data-chat-synonyms
--comment: The chat assistant's other words for sources and fields (was hard-coded in ChatMatcher.java). A field's words apply to that column in every source. Admins change them on the page afterwards.
UPDATE widget_source SET synonyms = 'client' WHERE code = 'customers';
UPDATE widget_source SET synonyms = 'security, stock' WHERE code = 'instruments';

UPDATE widget_source_field SET synonyms = 'assets under management' WHERE column_name = 'aum';
UPDATE widget_source_field SET synonyms = 'value, mv' WHERE column_name = 'market_value';
UPDATE widget_source_field SET synonyms = 'pnl, unrealized, gain, profit' WHERE column_name = 'unrealized_pnl';
UPDATE widget_source_field SET synonyms = 'rm, advisor, adviser, manager' WHERE column_name = 'relationship_manager';
UPDATE widget_source_field SET synonyms = 'risk' WHERE column_name = 'risk_profile';
UPDATE widget_source_field SET synonyms = 'type' WHERE column_name = 'account_type';
UPDATE widget_source_field SET synonyms = 'asset, allocation' WHERE column_name = 'asset_class';
UPDATE widget_source_field SET synonyms = 'onboarded, onboarding' WHERE column_name = 'onboarded_date';
UPDATE widget_source_field SET synonyms = 'opened' WHERE column_name = 'opened_date';
UPDATE widget_source_field SET synonyms = 'day change, change' WHERE column_name = 'day_change_pct';
UPDATE widget_source_field SET synonyms = 'holder' WHERE column_name = 'holders';
UPDATE widget_source_field SET synonyms = 'exposure' WHERE column_name = 'exposure';

--rollback UPDATE widget_source_field SET synonyms = NULL;
--rollback UPDATE widget_source SET synonyms = NULL;
