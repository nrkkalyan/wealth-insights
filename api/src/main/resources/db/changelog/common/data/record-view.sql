--liquibase formatted sql

--changeset omega-insights:data-record-view logicalFilePath:db/changelog/data/record-view.sql
--comment: The customer and account views, their columns, and the table columns that open them
INSERT INTO ui_column_set (column_set_id, description) VALUES
    ('customer-profile',   'Customer view: profile'),
    ('customer-accounts',  'Customer view: accounts'),
    ('customer-portfolios','Customer view: portfolios'),
    ('account-profile',    'Account view: profile'),
    ('account-portfolios', 'Account view: portfolios'),
    ('record-holdings',    'Customer and account views: holdings');

INSERT INTO ui_record_view (code, entity_code, title_column, subtitle_column, header_query, header_column_set) VALUES
    ('customer', 'Customer', 'name', 'customer_id',
     $$SELECT * FROM oi_v_customer_row WHERE customer_id = :id$$, 'customer-profile'),
    ('account', 'Account', 'account_id', 'customer',
     $$SELECT * FROM oi_v_account_row WHERE account_id = :id$$, 'account-profile');

INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, link_view, link_key) VALUES
    ('customer-profile',    1, 'segment',             'Segment',              NULL,             NULL,       NULL),
    ('customer-profile',    2, 'riskProfile',         'Risk profile',         NULL,             NULL,       NULL),
    ('customer-profile',    3, 'country',             'Country',              NULL,             NULL,       NULL),
    ('customer-profile',    4, 'relationshipManager', 'Relationship manager', NULL,             NULL,       NULL),
    ('customer-profile',    5, 'onboardedDate',       'Customer since',       NULL,             NULL,       NULL),
    ('customer-profile',    6, 'accounts',            'Accounts',             'number',         NULL,       NULL),
    ('customer-profile',    7, 'aum',                 'AUM',                  'currency',       NULL,       NULL),

    ('customer-accounts',   1, 'accountId',           'Account',              NULL,             'account',  'accountId'),
    ('customer-accounts',   2, 'accountType',         'Type',                 NULL,             NULL,       NULL),
    ('customer-accounts',   3, 'currency',            'Currency',             NULL,             NULL,       NULL),
    ('customer-accounts',   4, 'status',              'Status',               NULL,             NULL,       NULL),
    ('customer-accounts',   5, 'openedDate',          'Opened',               NULL,             NULL,       NULL),
    ('customer-accounts',   6, 'aum',                 'AUM',                  'currency',       NULL,       NULL),

    ('customer-portfolios', 1, 'name',                'Portfolio',            NULL,             NULL,       NULL),
    ('customer-portfolios', 2, 'accountId',           'Account',              NULL,             'account',  'accountId'),
    ('customer-portfolios', 3, 'strategy',            'Strategy',             NULL,             NULL,       NULL),
    ('customer-portfolios', 4, 'benchmark',           'Benchmark',            NULL,             NULL,       NULL),
    ('customer-portfolios', 5, 'positions',           'Positions',            'number',         NULL,       NULL),
    ('customer-portfolios', 6, 'marketValue',         'Market value',         'currency',       NULL,       NULL),

    ('account-profile',     1, 'customer',            'Customer',             NULL,             'customer', 'customerId'),
    ('account-profile',     2, 'accountType',         'Type',                 NULL,             NULL,       NULL),
    ('account-profile',     3, 'currency',            'Currency',             NULL,             NULL,       NULL),
    ('account-profile',     4, 'status',              'Status',               NULL,             NULL,       NULL),
    ('account-profile',     5, 'openedDate',          'Opened',               NULL,             NULL,       NULL),
    ('account-profile',     6, 'aum',                 'AUM',                  'currency',       NULL,       NULL),

    ('account-portfolios',  1, 'name',                'Portfolio',            NULL,             NULL,       NULL),
    ('account-portfolios',  2, 'strategy',            'Strategy',             NULL,             NULL,       NULL),
    ('account-portfolios',  3, 'benchmark',           'Benchmark',            NULL,             NULL,       NULL),
    ('account-portfolios',  4, 'inceptionDate',       'Inception',            NULL,             NULL,       NULL),
    ('account-portfolios',  5, 'positions',           'Positions',            'number',         NULL,       NULL),
    ('account-portfolios',  6, 'marketValue',         'Market value',         'currency',       NULL,       NULL),

    ('record-holdings',     1, 'portfolio',           'Portfolio',            NULL,             NULL,       NULL),
    ('record-holdings',     2, 'ticker',              'Ticker',               NULL,             NULL,       NULL),
    ('record-holdings',     3, 'instrument',          'Instrument',           NULL,             NULL,       NULL),
    ('record-holdings',     4, 'assetClass',          'Asset class',          NULL,             NULL,       NULL),
    ('record-holdings',     5, 'quantity',            'Quantity',             'number',         NULL,       NULL),
    ('record-holdings',     6, 'marketValue',         'Market value',         'currency',       NULL,       NULL),
    ('record-holdings',     7, 'unrealizedPnl',       'Unrealized P&L',       'signedCurrency', NULL,       NULL);

INSERT INTO ui_record_view_section (view_code, position, title, visual, value_format, column_set, section_query) VALUES
    ('customer', 1, 'Accounts', 'table', NULL, 'customer-accounts',
     $$SELECT * FROM oi_v_account_row WHERE customer_id = :id ORDER BY aum DESC, account_id$$),
    ('customer', 2, 'Allocation by asset class', 'donut', 'currency', NULL,
     $$SELECT asset_class, SUM(market_value) FROM oi_v_holding_row WHERE customer_id = :id
       GROUP BY asset_class ORDER BY 2 DESC$$),
    ('customer', 3, 'Portfolios', 'table', NULL, 'customer-portfolios',
     $$SELECT p.* FROM oi_v_portfolio_row p JOIN oi_account a ON a.account_id = p.account_id
       WHERE a.customer_id = :id ORDER BY p.market_value DESC, p.portfolio_id$$),
    ('customer', 4, 'Top 10 holdings', 'table', NULL, 'record-holdings',
     $$SELECT * FROM oi_v_holding_row WHERE customer_id = :id ORDER BY market_value DESC, holding_id LIMIT 10$$),

    ('account', 1, 'Portfolios', 'table', NULL, 'account-portfolios',
     $$SELECT * FROM oi_v_portfolio_row WHERE account_id = :id ORDER BY market_value DESC, portfolio_id$$),
    ('account', 2, 'Allocation by asset class', 'donut', 'currency', NULL,
     $$SELECT asset_class, SUM(market_value) FROM oi_v_holding_row WHERE account_id = :id
       GROUP BY asset_class ORDER BY 2 DESC$$),
    ('account', 3, 'Holdings', 'table', NULL, 'record-holdings',
     $$SELECT * FROM oi_v_holding_row WHERE account_id = :id ORDER BY market_value DESC, holding_id$$);

-- Existing tables link their customer and account columns to the views.
UPDATE ui_column_set_column SET link_view = 'customer', link_key = 'customerId'
 WHERE (column_set_id = 'customer' AND column_key IN ('customerId', 'name'))
    OR (column_set_id = 'account' AND column_key = 'customer')
    OR (column_set_id = 'holding' AND column_key = 'customer')
    OR (column_set_id = 'top-customers' AND column_key = 'name')
    OR (column_set_id = 'recent-accounts' AND column_key = 'customer');
UPDATE ui_column_set_column SET link_view = 'account', link_key = 'accountId'
 WHERE column_set_id IN ('account', 'recent-accounts') AND column_key = 'accountId';
INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, link_view, link_key) VALUES
    ('portfolio', 8, 'accountId', 'Account', NULL, 'account', 'accountId');

-- Widget builder tables link the same way.
UPDATE ui_widget_source_field SET link_view = 'customer', link_key = 'customer_id'
 WHERE (source_code = 'customers' AND column_name IN ('customer_id', 'name'))
    OR (source_code = 'accounts' AND column_name = 'customer')
    OR (source_code = 'holdings' AND column_name = 'customer');
UPDATE ui_widget_source_field SET link_view = 'account', link_key = 'account_id'
 WHERE source_code = 'accounts' AND column_name = 'account_id';

--rollback UPDATE ui_widget_source_field SET link_view = NULL, link_key = NULL;
--rollback DELETE FROM ui_column_set_column WHERE column_set_id = 'portfolio' AND position = 8;
--rollback UPDATE ui_column_set_column SET link_view = NULL, link_key = NULL;
--rollback DELETE FROM ui_record_view_section;
--rollback DELETE FROM ui_column_set_column WHERE column_set_id IN ('customer-profile', 'customer-accounts', 'customer-portfolios', 'account-profile', 'account-portfolios', 'record-holdings');
--rollback DELETE FROM ui_record_view;
--rollback DELETE FROM ui_column_set WHERE column_set_id IN ('customer-profile', 'customer-accounts', 'customer-portfolios', 'account-profile', 'account-portfolios', 'record-holdings');
