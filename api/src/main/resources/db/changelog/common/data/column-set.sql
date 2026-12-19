--liquibase formatted sql

--changeset omega-insights:data-column-set logicalFilePath:db/changelog/data/column-set.sql
--comment: Column lists of the table widgets and the detail views
INSERT INTO ui_column_set (column_set_id, description) VALUES
    ('customer',        'Customer records'),
    ('account',         'Account records'),
    ('portfolio',       'Portfolio records'),
    ('holding',         'Holding records'),
    ('instrument',      'Instrument records'),
    ('top-customers',   'Top customers table'),
    ('recent-accounts', 'Recently opened accounts table'),
    ('top-holdings',    'Top holdings table'),
    ('price-movers',    'Price movers table');

INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format) VALUES
    ('customer',        1, 'customerId',          'Customer ID',          NULL),
    ('customer',        2, 'name',                'Name',                 NULL),
    ('customer',        3, 'segment',             'Segment',              NULL),
    ('customer',        4, 'riskProfile',         'Risk profile',         NULL),
    ('customer',        5, 'country',             'Country',              NULL),
    ('customer',        6, 'relationshipManager', 'Relationship manager', NULL),
    ('customer',        7, 'accounts',            'Accounts',             'number'),
    ('customer',        8, 'aum',                 'AUM',                  'currency'),

    ('account',         1, 'accountId',           'Account ID',           NULL),
    ('account',         2, 'customer',            'Customer',             NULL),
    ('account',         3, 'accountType',         'Type',                 NULL),
    ('account',         4, 'currency',            'Currency',             NULL),
    ('account',         5, 'status',              'Status',               NULL),
    ('account',         6, 'openedDate',          'Opened',               NULL),
    ('account',         7, 'aum',                 'AUM',                  'currency'),

    ('portfolio',       1, 'portfolioId',         'Portfolio ID',         NULL),
    ('portfolio',       2, 'name',                'Name',                 NULL),
    ('portfolio',       3, 'customer',            'Customer',             NULL),
    ('portfolio',       4, 'strategy',            'Strategy',             NULL),
    ('portfolio',       5, 'benchmark',           'Benchmark',            NULL),
    ('portfolio',       6, 'positions',           'Positions',            'number'),
    ('portfolio',       7, 'marketValue',         'Market value',         'currency'),

    ('holding',         1, 'holdingId',           'Holding ID',           NULL),
    ('holding',         2, 'portfolio',           'Portfolio',            NULL),
    ('holding',         3, 'customer',            'Customer',             NULL),
    ('holding',         4, 'ticker',              'Ticker',               NULL),
    ('holding',         5, 'instrument',          'Instrument',           NULL),
    ('holding',         6, 'assetClass',          'Asset class',          NULL),
    ('holding',         7, 'quantity',            'Quantity',             'number'),
    ('holding',         8, 'marketValue',         'Market value',         'currency'),
    ('holding',         9, 'unrealizedPnl',       'Unrealized P&L',       'signedCurrency'),

    ('instrument',      1, 'ticker',              'Ticker',               NULL),
    ('instrument',      2, 'name',                'Name',                 NULL),
    ('instrument',      3, 'assetClass',          'Asset class',          NULL),
    ('instrument',      4, 'sector',              'Sector',               NULL),
    ('instrument',      5, 'currency',            'Currency',             NULL),
    ('instrument',      6, 'price',               'Price',                'number'),
    ('instrument',      7, 'dayChangePct',        'Day change',           'signedPercent'),
    ('instrument',      8, 'holders',             'Positions held',       'number'),
    ('instrument',      9, 'exposure',            'Total exposure',       'currency'),

    ('top-customers',   1, 'name',                'Customer',             NULL),
    ('top-customers',   2, 'segment',             'Segment',              NULL),
    ('top-customers',   3, 'accounts',            'Accounts',             'number'),
    ('top-customers',   4, 'aum',                 'AUM',                  'currency'),

    ('recent-accounts', 1, 'accountId',           'Account',              NULL),
    ('recent-accounts', 2, 'customer',            'Customer',             NULL),
    ('recent-accounts', 3, 'accountType',         'Type',                 NULL),
    ('recent-accounts', 4, 'status',              'Status',               NULL),
    ('recent-accounts', 5, 'openedDate',          'Opened',               NULL),

    ('top-holdings',    1, 'ticker',              'Ticker',               NULL),
    ('top-holdings',    2, 'name',                'Instrument',           NULL),
    ('top-holdings',    3, 'holders',             'Positions',            'number'),
    ('top-holdings',    4, 'exposure',            'Market value',         'currency'),

    ('price-movers',    1, 'ticker',              'Ticker',               NULL),
    ('price-movers',    2, 'name',                'Instrument',           NULL),
    ('price-movers',    3, 'price',               'Price',                'number'),
    ('price-movers',    4, 'dayChangePct',        'Day change',           'signedPercent');

--rollback DELETE FROM ui_column_set_column;
--rollback DELETE FROM ui_column_set;
