--liquibase formatted sql

--changeset omega-insights:data-widget-builder logicalFilePath:db/changelog/data/widget-builder.sql
--comment: What the widget builder offers: visual sizes, sources (views), their fields, and aggregates
UPDATE ui_widget_visual SET label = 'Horizontal bars' WHERE code = 'hbar';
UPDATE ui_widget_visual SET default_w = 3, default_h = 4, min_w = 2, min_h = 3 WHERE code = 'kpi';
UPDATE ui_widget_visual SET default_w = 6, default_h = 8, min_w = 4, min_h = 6 WHERE code IN ('line', 'table');

INSERT INTO ui_widget_source (code, label, record_noun, entity_code, view_name, detail_title, detail_column_set, detail_order, sort_order) VALUES
    ('customers',   'Customers',   'customers',   'Customer',   'oi_v_customer_row',   'Customers',   'customer',   'aum',          10),
    ('accounts',    'Accounts',    'accounts',    'Account',    'oi_v_account_row',    'Accounts',    'account',    'aum',          20),
    ('portfolios',  'Portfolios',  'portfolios',  'Portfolio',  'oi_v_portfolio_row',  'Portfolios',  'portfolio',  'market_value', 30),
    ('holdings',    'Holdings',    'holdings',    'Holdings',   'oi_v_holding_row',    'Holdings',    'holding',    'market_value', 40),
    ('instruments', 'Instruments', 'instruments', 'Instrument', 'oi_v_instrument_row', 'Instruments', 'instrument', 'exposure',     50);

INSERT INTO ui_widget_source_field (source_code, column_name, label, field_role, value_format, sort_order) VALUES
    ('customers',   'customer_id',          'Customer ID',          'attribute', NULL,             10),
    ('customers',   'name',                 'Name',                 'attribute', NULL,             20),
    ('customers',   'segment',              'Segment',              'dimension', NULL,             30),
    ('customers',   'risk_profile',         'Risk profile',         'dimension', NULL,             40),
    ('customers',   'country',              'Country',              'dimension', NULL,             50),
    ('customers',   'relationship_manager', 'Relationship manager', 'dimension', NULL,             60),
    ('customers',   'onboarded_date',       'Onboarded',            'date',      'date',           70),
    ('customers',   'accounts',             'Accounts',             'measure',   'number',         80),
    ('customers',   'aum',                  'AUM',                  'measure',   'currency',       90),

    ('accounts',    'account_id',           'Account ID',           'attribute', NULL,             10),
    ('accounts',    'customer',             'Customer',             'attribute', NULL,             20),
    ('accounts',    'account_type',         'Account type',         'dimension', NULL,             30),
    ('accounts',    'currency',             'Currency',             'dimension', NULL,             40),
    ('accounts',    'status',               'Status',               'dimension', NULL,             50),
    ('accounts',    'opened_date',          'Opened',               'date',      'date',           60),
    ('accounts',    'aum',                  'AUM',                  'measure',   'currency',       70),

    ('portfolios',  'portfolio_id',         'Portfolio ID',         'attribute', NULL,             10),
    ('portfolios',  'name',                 'Name',                 'attribute', NULL,             20),
    ('portfolios',  'customer',             'Customer',             'attribute', NULL,             30),
    ('portfolios',  'strategy',             'Strategy',             'dimension', NULL,             40),
    ('portfolios',  'benchmark',            'Benchmark',            'dimension', NULL,             50),
    ('portfolios',  'inception_date',       'Inception',            'date',      'date',           60),
    ('portfolios',  'positions',            'Positions',            'measure',   'number',         70),
    ('portfolios',  'market_value',         'Market value',         'measure',   'currency',       80),

    ('holdings',    'holding_id',           'Holding ID',           'attribute', NULL,             10),
    ('holdings',    'portfolio',            'Portfolio',            'attribute', NULL,             20),
    ('holdings',    'customer',             'Customer',             'attribute', NULL,             30),
    ('holdings',    'ticker',               'Ticker',               'attribute', NULL,             40),
    ('holdings',    'instrument',           'Instrument',           'dimension', NULL,             50),
    ('holdings',    'asset_class',          'Asset class',          'dimension', NULL,             60),
    ('holdings',    'quantity',             'Quantity',             'measure',   'number',         70),
    ('holdings',    'market_value',         'Market value',         'measure',   'currency',       80),
    ('holdings',    'unrealized_pnl',       'Unrealized P&L',       'measure',   'signedCurrency', 90),

    ('instruments', 'ticker',               'Ticker',               'attribute', NULL,             10),
    ('instruments', 'name',                 'Name',                 'attribute', NULL,             20),
    ('instruments', 'asset_class',          'Asset class',          'dimension', NULL,             30),
    ('instruments', 'sector',               'Sector',               'dimension', NULL,             40),
    ('instruments', 'currency',             'Currency',             'dimension', NULL,             50),
    ('instruments', 'price',                'Price',                'attribute', 'number',         60),
    ('instruments', 'day_change_pct',       'Day change',           'attribute', 'signedPercent',  70),
    ('instruments', 'holders',              'Positions held',       'measure',   'number',         80),
    ('instruments', 'exposure',             'Total exposure',       'measure',   'currency',       90);

INSERT INTO ui_widget_aggregate (code, label, sql_function, needs_field, sort_order) VALUES
    ('count', 'Number of records', 'COUNT', FALSE, 10),
    ('sum',   'Sum of',            'SUM',   TRUE,  20),
    ('avg',   'Average of',        'AVG',   TRUE,  30),
    ('min',   'Smallest',          'MIN',   TRUE,  40),
    ('max',   'Largest',           'MAX',   TRUE,  50);

--rollback UPDATE ui_widget_visual SET label = 'Bar chart' WHERE code = 'hbar';
--rollback DELETE FROM ui_widget_aggregate;
--rollback DELETE FROM ui_widget_source_field;
--rollback DELETE FROM ui_widget_source;
