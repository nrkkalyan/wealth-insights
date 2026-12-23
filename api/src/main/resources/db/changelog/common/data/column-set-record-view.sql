--liquibase formatted sql

--changeset omega-insights:data-column-set-record-view
--comment: The column lists of table widgets, details and record views, and the record views (customer, account, instrument). They refer to each other, so they are in one file, inserted in this order: the column sets of the record view headers, the record views, then the other column sets (a row can open a record view: row_link_view), their columns (a cell can open one: link_view) and the record view sections.
INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key) VALUES
    ('customer-profile',   'Customer view: profile',   NULL, NULL),
    ('account-profile',    'Account view: profile',    NULL, NULL),
    ('instrument-profile', 'Instrument view: profile', NULL, NULL);

INSERT INTO ui_record_view (code, entity_code, title_column, subtitle_column, header_query, header_column_set) VALUES
    ('customer', 'Customer', 'name', 'customer_id',
     'SELECT * FROM oi_v_customer_row WHERE customer_id = :id', 'customer-profile'),
    ('account', 'Account', 'account_id', 'customer',
     'SELECT * FROM oi_v_account_row WHERE account_id = :id', 'account-profile'),
    ('instrument', 'Instrument', 'name', 'ticker',
     'SELECT * FROM oi_v_instrument_row WHERE instrument_id = :id', 'instrument-profile');

INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key) VALUES
    ('customer',             'Customer records',                     'customer',   'customerId'),
    ('account',              'Account records',                      'account',    'accountId'),
    ('portfolio',            'Portfolio records',                    NULL,         NULL),
    ('holding',              'Holding records',                      NULL,         NULL),
    ('instrument',           'Instrument records',                   'instrument', 'instrumentId'),
    ('top-customers',        'Top customers table',                  'customer',   'customerId'),
    ('recent-accounts',      'Recently opened accounts table',       'account',    'accountId'),
    ('top-holdings',         'Top holdings table',                   'instrument', 'instrumentId'),
    ('price-movers',         'Price movers table',                   'instrument', 'instrumentId'),
    ('customer-sector',      'Customers by sector records',          'customer',   'customerId'),
    ('customer-accounts',    'Customer view: accounts',              'account',    'accountId'),
    ('customer-portfolios',  'Customer view: portfolios',            NULL,         NULL),
    ('account-portfolios',   'Account view: portfolios',             NULL,         NULL),
    ('record-holdings',      'Customer and account views: holdings', NULL,         NULL),
    ('instrument-positions', 'Instrument view: positions',           NULL,         NULL);

INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, link_view, link_key) VALUES
    ('customer-profile',     1, 'segment',             'Segment',              NULL,             NULL,         NULL),
    ('customer-profile',     2, 'riskProfile',         'Risk profile',         NULL,             NULL,         NULL),
    ('customer-profile',     3, 'country',             'Country',              NULL,             NULL,         NULL),
    ('customer-profile',     4, 'relationshipManager', 'Relationship manager', NULL,             NULL,         NULL),
    ('customer-profile',     5, 'onboardedDate',       'Customer since',       NULL,             NULL,         NULL),
    ('customer-profile',     6, 'accounts',            'Accounts',             'number',         NULL,         NULL),
    ('customer-profile',     7, 'aum',                 'AUM',                  'currency',       NULL,         NULL),

    ('account-profile',      1, 'customer',            'Customer',             NULL,             'customer',   'customerId'),
    ('account-profile',      2, 'accountType',         'Type',                 NULL,             NULL,         NULL),
    ('account-profile',      3, 'currency',            'Currency',             NULL,             NULL,         NULL),
    ('account-profile',      4, 'status',              'Status',               NULL,             NULL,         NULL),
    ('account-profile',      5, 'openedDate',          'Opened',               NULL,             NULL,         NULL),
    ('account-profile',      6, 'aum',                 'AUM',                  'currency',       NULL,         NULL),

    ('instrument-profile',   1, 'assetClass',          'Asset class',          NULL,             NULL,         NULL),
    ('instrument-profile',   2, 'sector',              'Sector',               NULL,             NULL,         NULL),
    ('instrument-profile',   3, 'currency',            'Currency',             NULL,             NULL,         NULL),
    ('instrument-profile',   4, 'price',               'Price',                'number',         NULL,         NULL),
    ('instrument-profile',   5, 'dayChangePct',        'Day change',           'signedPercent',  NULL,         NULL),
    ('instrument-profile',   6, 'holders',             'Positions held',       'number',         NULL,         NULL),
    ('instrument-profile',   7, 'exposure',            'Total exposure',       'currency',       NULL,         NULL),

    ('customer',             1, 'customerId',          'Customer ID',          NULL,             'customer',   'customerId'),
    ('customer',             2, 'name',                'Name',                 NULL,             'customer',   'customerId'),
    ('customer',             3, 'segment',             'Segment',              NULL,             NULL,         NULL),
    ('customer',             4, 'riskProfile',         'Risk profile',         NULL,             NULL,         NULL),
    ('customer',             5, 'country',             'Country',              NULL,             NULL,         NULL),
    ('customer',             6, 'relationshipManager', 'Relationship manager', NULL,             NULL,         NULL),
    ('customer',             7, 'accounts',            'Accounts',             'number',         NULL,         NULL),
    ('customer',             8, 'aum',                 'AUM',                  'currency',       NULL,         NULL),

    ('account',              1, 'accountId',           'Account ID',           NULL,             'account',    'accountId'),
    ('account',              2, 'customer',            'Customer',             NULL,             'customer',   'customerId'),
    ('account',              3, 'accountType',         'Type',                 NULL,             NULL,         NULL),
    ('account',              4, 'currency',            'Currency',             NULL,             NULL,         NULL),
    ('account',              5, 'status',              'Status',               NULL,             NULL,         NULL),
    ('account',              6, 'openedDate',          'Opened',               NULL,             NULL,         NULL),
    ('account',              7, 'aum',                 'AUM',                  'currency',       NULL,         NULL),

    ('portfolio',            1, 'portfolioId',         'Portfolio ID',         NULL,             NULL,         NULL),
    ('portfolio',            2, 'name',                'Name',                 NULL,             NULL,         NULL),
    ('portfolio',            3, 'customer',            'Customer',             NULL,             NULL,         NULL),
    ('portfolio',            4, 'strategy',            'Strategy',             NULL,             NULL,         NULL),
    ('portfolio',            5, 'benchmark',           'Benchmark',            NULL,             NULL,         NULL),
    ('portfolio',            6, 'positions',           'Positions',            'number',         NULL,         NULL),
    ('portfolio',            7, 'marketValue',         'Market value',         'currency',       NULL,         NULL),
    ('portfolio',            8, 'accountId',           'Account',              NULL,             'account',    'accountId'),

    ('holding',              1, 'holdingId',           'Holding ID',           NULL,             NULL,         NULL),
    ('holding',              2, 'portfolio',           'Portfolio',            NULL,             NULL,         NULL),
    ('holding',              3, 'customer',            'Customer',             NULL,             'customer',   'customerId'),
    ('holding',              4, 'ticker',              'Ticker',               NULL,             'instrument', 'instrumentId'),
    ('holding',              5, 'instrument',          'Instrument',           NULL,             'instrument', 'instrumentId'),
    ('holding',              6, 'assetClass',          'Asset class',          NULL,             NULL,         NULL),
    ('holding',              7, 'quantity',            'Quantity',             'number',         NULL,         NULL),
    ('holding',              8, 'marketValue',         'Market value',         'currency',       NULL,         NULL),
    ('holding',              9, 'unrealizedPnl',       'Unrealized P&L',       'signedCurrency', NULL,         NULL),

    ('instrument',           1, 'ticker',              'Ticker',               NULL,             NULL,         NULL),
    ('instrument',           2, 'name',                'Name',                 NULL,             NULL,         NULL),
    ('instrument',           3, 'assetClass',          'Asset class',          NULL,             NULL,         NULL),
    ('instrument',           4, 'sector',              'Sector',               NULL,             NULL,         NULL),
    ('instrument',           5, 'currency',            'Currency',             NULL,             NULL,         NULL),
    ('instrument',           6, 'price',               'Price',                'number',         NULL,         NULL),
    ('instrument',           7, 'dayChangePct',        'Day change',           'signedPercent',  NULL,         NULL),
    ('instrument',           8, 'holders',             'Positions held',       'number',         NULL,         NULL),
    ('instrument',           9, 'exposure',            'Total exposure',       'currency',       NULL,         NULL),

    ('top-customers',        1, 'name',                'Customer',             NULL,             'customer',   'customerId'),
    ('top-customers',        2, 'segment',             'Segment',              NULL,             NULL,         NULL),
    ('top-customers',        3, 'accounts',            'Accounts',             'number',         NULL,         NULL),
    ('top-customers',        4, 'aum',                 'AUM',                  'currency',       NULL,         NULL),

    ('recent-accounts',      1, 'accountId',           'Account',              NULL,             'account',    'accountId'),
    ('recent-accounts',      2, 'customer',            'Customer',             NULL,             'customer',   'customerId'),
    ('recent-accounts',      3, 'accountType',         'Type',                 NULL,             NULL,         NULL),
    ('recent-accounts',      4, 'status',              'Status',               NULL,             NULL,         NULL),
    ('recent-accounts',      5, 'openedDate',          'Opened',               NULL,             NULL,         NULL),

    ('top-holdings',         1, 'ticker',              'Ticker',               NULL,             NULL,         NULL),
    ('top-holdings',         2, 'name',                'Instrument',           NULL,             NULL,         NULL),
    ('top-holdings',         3, 'holders',             'Positions',            'number',         NULL,         NULL),
    ('top-holdings',         4, 'exposure',            'Market value',         'currency',       NULL,         NULL),

    ('price-movers',         1, 'ticker',              'Ticker',               NULL,             NULL,         NULL),
    ('price-movers',         2, 'name',                'Instrument',           NULL,             NULL,         NULL),
    ('price-movers',         3, 'price',               'Price',                'number',         NULL,         NULL),
    ('price-movers',         4, 'dayChangePct',        'Day change',           'signedPercent',  NULL,         NULL),

    ('customer-sector',      1, 'customerId',          'Customer ID',          NULL,             NULL,         NULL),
    ('customer-sector',      2, 'customer',            'Customer',             NULL,             'customer',   'customerId'),
    ('customer-sector',      3, 'segment',             'Segment',              NULL,             NULL,         NULL),
    ('customer-sector',      4, 'sector',              'Sector',               NULL,             NULL,         NULL),
    ('customer-sector',      5, 'holdings',            'Holdings',             'number',         NULL,         NULL),
    ('customer-sector',      6, 'exposure',            'Exposure',             'currency',       NULL,         NULL),
    ('customer-sector',      7, 'share',               'Share of holdings',    'percent',        NULL,         NULL),

    ('customer-accounts',    1, 'accountId',           'Account',              NULL,             'account',    'accountId'),
    ('customer-accounts',    2, 'accountType',         'Type',                 NULL,             NULL,         NULL),
    ('customer-accounts',    3, 'currency',            'Currency',             NULL,             NULL,         NULL),
    ('customer-accounts',    4, 'status',              'Status',               NULL,             NULL,         NULL),
    ('customer-accounts',    5, 'openedDate',          'Opened',               NULL,             NULL,         NULL),
    ('customer-accounts',    6, 'aum',                 'AUM',                  'currency',       NULL,         NULL),

    ('customer-portfolios',  1, 'name',                'Portfolio',            NULL,             NULL,         NULL),
    ('customer-portfolios',  2, 'accountId',           'Account',              NULL,             'account',    'accountId'),
    ('customer-portfolios',  3, 'strategy',            'Strategy',             NULL,             NULL,         NULL),
    ('customer-portfolios',  4, 'benchmark',           'Benchmark',            NULL,             NULL,         NULL),
    ('customer-portfolios',  5, 'positions',           'Positions',            'number',         NULL,         NULL),
    ('customer-portfolios',  6, 'marketValue',         'Market value',         'currency',       NULL,         NULL),

    ('account-portfolios',   1, 'name',                'Portfolio',            NULL,             NULL,         NULL),
    ('account-portfolios',   2, 'strategy',            'Strategy',             NULL,             NULL,         NULL),
    ('account-portfolios',   3, 'benchmark',           'Benchmark',            NULL,             NULL,         NULL),
    ('account-portfolios',   4, 'inceptionDate',       'Inception',            NULL,             NULL,         NULL),
    ('account-portfolios',   5, 'positions',           'Positions',            'number',         NULL,         NULL),
    ('account-portfolios',   6, 'marketValue',         'Market value',         'currency',       NULL,         NULL),

    ('record-holdings',      1, 'portfolio',           'Portfolio',            NULL,             NULL,         NULL),
    ('record-holdings',      2, 'ticker',              'Ticker',               NULL,             'instrument', 'instrumentId'),
    ('record-holdings',      3, 'instrument',          'Instrument',           NULL,             'instrument', 'instrumentId'),
    ('record-holdings',      4, 'assetClass',          'Asset class',          NULL,             NULL,         NULL),
    ('record-holdings',      5, 'quantity',            'Quantity',             'number',         NULL,         NULL),
    ('record-holdings',      6, 'marketValue',         'Market value',         'currency',       NULL,         NULL),
    ('record-holdings',      7, 'unrealizedPnl',       'Unrealized P&L',       'signedCurrency', NULL,         NULL),

    ('instrument-positions', 1, 'customer',            'Customer',             NULL,             'customer',   'customerId'),
    ('instrument-positions', 2, 'portfolio',           'Portfolio',            NULL,             NULL,         NULL),
    ('instrument-positions', 3, 'quantity',            'Quantity',             'number',         NULL,         NULL),
    ('instrument-positions', 4, 'marketValue',         'Market value',         'currency',       NULL,         NULL),
    ('instrument-positions', 5, 'unrealizedPnl',       'Unrealized P&L',       'signedCurrency', NULL,         NULL);

INSERT INTO ui_record_view_section (view_code, position, title, visual, value_format, column_set, section_query) VALUES
    ('customer', 1, 'Accounts', 'table', NULL, 'customer-accounts',
     'SELECT * FROM oi_v_account_row WHERE customer_id = :id ORDER BY aum DESC, account_id'),
    ('customer', 2, 'Allocation by asset class', 'donut', 'currency', NULL,
     'SELECT asset_class, SUM(market_value) FROM oi_v_holding_row WHERE customer_id = :id
       GROUP BY asset_class ORDER BY 2 DESC'),
    ('customer', 3, 'Portfolios', 'table', NULL, 'customer-portfolios',
     'SELECT p.* FROM oi_v_portfolio_row p JOIN oi_account a ON a.account_id = p.account_id
       WHERE a.customer_id = :id ORDER BY p.market_value DESC, p.portfolio_id'),
    ('customer', 4, 'Top 10 holdings', 'table', NULL, 'record-holdings',
     'SELECT TOP 10 * FROM oi_v_holding_row WHERE customer_id = :id ORDER BY market_value DESC, holding_id'),

    ('account', 1, 'Portfolios', 'table', NULL, 'account-portfolios',
     'SELECT * FROM oi_v_portfolio_row WHERE account_id = :id ORDER BY market_value DESC, portfolio_id'),
    ('account', 2, 'Allocation by asset class', 'donut', 'currency', NULL,
     'SELECT asset_class, SUM(market_value) FROM oi_v_holding_row WHERE account_id = :id
       GROUP BY asset_class ORDER BY 2 DESC'),
    ('account', 3, 'Holdings', 'table', NULL, 'record-holdings',
     'SELECT * FROM oi_v_holding_row WHERE account_id = :id ORDER BY market_value DESC, holding_id'),

    ('instrument', 1, 'Positions', 'table', NULL, 'instrument-positions',
     'SELECT * FROM oi_v_holding_row WHERE instrument_id = :id ORDER BY market_value DESC, holding_id'),
    ('instrument', 2, 'Exposure by customer segment', 'donut', 'currency', NULL,
     'SELECT c.segment, SUM(h.market_value) FROM oi_v_holding_row h JOIN oi_customer c ON c.customer_id = h.customer_id
       WHERE h.instrument_id = :id GROUP BY c.segment ORDER BY 2 DESC');

--rollback DELETE FROM ui_record_view_section;
--rollback DELETE FROM ui_column_set_column;
--rollback DELETE FROM ui_record_view;
--rollback DELETE FROM ui_column_set;
