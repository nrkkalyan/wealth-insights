--liquibase formatted sql

--changeset omega-insights:data-widget-builder
--comment: What the widget builder offers: sources (views) and their fields, and aggregates. A row of a source can open a record view (row_link_view), and so can a cell of a field (link_view). synonyms are the chat assistant's other words for a source or a field; admins change them on the page afterwards.
INSERT INTO ui_widget_source (code, label, record_noun, entity_code, view_name, detail_title, detail_column_set, detail_order, sort_order, row_link_view, row_link_key, synonyms) VALUES
    ('customers',   'Customers',   'customers',   'Customer',   'oi_v_customer_row',   'Customers',   'customer',   'aum',          10, 'customer',   'customer_id',   'client'),
    ('accounts',    'Accounts',    'accounts',    'Account',    'oi_v_account_row',    'Accounts',    'account',    'aum',          20, 'account',    'account_id',    NULL),
    ('portfolios',  'Portfolios',  'portfolios',  'Portfolio',  'oi_v_portfolio_row',  'Portfolios',  'portfolio',  'market_value', 30, NULL,         NULL,            NULL),
    ('holdings',    'Holdings',    'holdings',    'Holdings',   'oi_v_holding_row',    'Holdings',    'holding',    'market_value', 40, NULL,         NULL,            NULL),
    ('instruments', 'Instruments', 'instruments', 'Instrument', 'oi_v_instrument_row', 'Instruments', 'instrument', 'exposure',     50, 'instrument', 'instrument_id', 'security, stock');

INSERT INTO ui_widget_source_field (source_code, column_name, label, field_role, value_format, sort_order, link_view, link_key, synonyms) VALUES
    ('customers',   'customer_id',          'Customer ID',          'attribute', NULL,             10, 'customer',   'customer_id',   NULL),
    ('customers',   'name',                 'Name',                 'attribute', NULL,             20, 'customer',   'customer_id',   NULL),
    ('customers',   'segment',              'Segment',              'dimension', NULL,             30, NULL,         NULL,            NULL),
    ('customers',   'risk_profile',         'Risk profile',         'dimension', NULL,             40, NULL,         NULL,            'risk'),
    ('customers',   'country',              'Country',              'dimension', NULL,             50, NULL,         NULL,            NULL),
    ('customers',   'relationship_manager', 'Relationship manager', 'dimension', NULL,             60, NULL,         NULL,            'rm, advisor, adviser, manager'),
    ('customers',   'onboarded_date',       'Onboarded',            'date',      'date',           70, NULL,         NULL,            'onboarded, onboarding'),
    ('customers',   'accounts',             'Accounts',             'measure',   'number',         80, NULL,         NULL,            NULL),
    ('customers',   'aum',                  'AUM',                  'measure',   'currency',       90, NULL,         NULL,            'assets under management'),

    ('accounts',    'account_id',           'Account ID',           'attribute', NULL,             10, 'account',    'account_id',    NULL),
    ('accounts',    'customer',             'Customer',             'attribute', NULL,             20, 'customer',   'customer_id',   NULL),
    ('accounts',    'account_type',         'Account type',         'dimension', NULL,             30, NULL,         NULL,            'type'),
    ('accounts',    'currency',             'Currency',             'dimension', NULL,             40, NULL,         NULL,            NULL),
    ('accounts',    'status',               'Status',               'dimension', NULL,             50, NULL,         NULL,            NULL),
    ('accounts',    'opened_date',          'Opened',               'date',      'date',           60, NULL,         NULL,            'opened'),
    ('accounts',    'aum',                  'AUM',                  'measure',   'currency',       70, NULL,         NULL,            'assets under management'),

    ('portfolios',  'portfolio_id',         'Portfolio ID',         'attribute', NULL,             10, NULL,         NULL,            NULL),
    ('portfolios',  'name',                 'Name',                 'attribute', NULL,             20, NULL,         NULL,            NULL),
    ('portfolios',  'customer',             'Customer',             'attribute', NULL,             30, NULL,         NULL,            NULL),
    ('portfolios',  'strategy',             'Strategy',             'dimension', NULL,             40, NULL,         NULL,            NULL),
    ('portfolios',  'benchmark',            'Benchmark',            'dimension', NULL,             50, NULL,         NULL,            NULL),
    ('portfolios',  'inception_date',       'Inception',            'date',      'date',           60, NULL,         NULL,            NULL),
    ('portfolios',  'positions',            'Positions',            'measure',   'number',         70, NULL,         NULL,            NULL),
    ('portfolios',  'market_value',         'Market value',         'measure',   'currency',       80, NULL,         NULL,            'value, mv'),

    ('holdings',    'holding_id',           'Holding ID',           'attribute', NULL,             10, NULL,         NULL,            NULL),
    ('holdings',    'portfolio',            'Portfolio',            'attribute', NULL,             20, NULL,         NULL,            NULL),
    ('holdings',    'customer',             'Customer',             'attribute', NULL,             30, 'customer',   'customer_id',   NULL),
    ('holdings',    'ticker',               'Ticker',               'attribute', NULL,             40, 'instrument', 'instrument_id', NULL),
    ('holdings',    'instrument',           'Instrument',           'dimension', NULL,             50, 'instrument', 'instrument_id', NULL),
    ('holdings',    'asset_class',          'Asset class',          'dimension', NULL,             60, NULL,         NULL,            'asset, allocation'),
    ('holdings',    'sector',               'Sector',               'dimension', NULL,             65, NULL,         NULL,            NULL),
    ('holdings',    'quantity',             'Quantity',             'measure',   'number',         70, NULL,         NULL,            NULL),
    ('holdings',    'market_value',         'Market value',         'measure',   'currency',       80, NULL,         NULL,            'value, mv'),
    ('holdings',    'unrealized_pnl',       'Unrealized P&L',       'measure',   'signedCurrency', 90, NULL,         NULL,            'pnl, unrealized, gain, profit'),

    ('instruments', 'ticker',               'Ticker',               'attribute', NULL,             10, NULL,         NULL,            NULL),
    ('instruments', 'name',                 'Name',                 'attribute', NULL,             20, NULL,         NULL,            NULL),
    ('instruments', 'asset_class',          'Asset class',          'dimension', NULL,             30, NULL,         NULL,            'asset, allocation'),
    ('instruments', 'sector',               'Sector',               'dimension', NULL,             40, NULL,         NULL,            NULL),
    ('instruments', 'currency',             'Currency',             'dimension', NULL,             50, NULL,         NULL,            NULL),
    ('instruments', 'price',                'Price',                'attribute', 'number',         60, NULL,         NULL,            NULL),
    ('instruments', 'day_change_pct',       'Day change',           'attribute', 'signedPercent',  70, NULL,         NULL,            'day change, change'),
    ('instruments', 'holders',              'Positions held',       'measure',   'number',         80, NULL,         NULL,            'holder'),
    ('instruments', 'exposure',             'Total exposure',       'measure',   'currency',       90, NULL,         NULL,            'exposure');

INSERT INTO ui_widget_aggregate (code, label, sql_function, needs_field, sort_order) VALUES
    ('count', 'Number of records', 'COUNT', 0, 10),
    ('sum',   'Sum of',            'SUM',   1, 20),
    ('avg',   'Average of',        'AVG',   1, 30),
    ('min',   'Smallest',          'MIN',   1, 40),
    ('max',   'Largest',           'MAX',   1, 50);

--rollback DELETE FROM ui_widget_aggregate;
--rollback DELETE FROM ui_widget_source_field;
--rollback DELETE FROM ui_widget_source;
