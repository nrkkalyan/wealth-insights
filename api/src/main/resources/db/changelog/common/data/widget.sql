--liquibase formatted sql

--changeset omega-insights:data-widget
--comment: The widget catalog. Queries are ordinary SQL strings, so a quote inside one is doubled (''HNW'') and the SQL runs on SQL Server and on H2 (in its MSSQLServer mode). Filtered detail queries compare against :category, which is null when the details are not narrowed to a chart category.
INSERT INTO ui_widget (widget_id, entity_code, sort_order, title, description, visual, value_format,
                    default_w, default_h, min_w, min_h, data_query, table_column_set,
                    detail_title, detail_column_set, detail_query) VALUES

-- ---------- Customer ----------
('customer-count', 'Customer', 10, 'Total customers',
 'Number of customers, with how many are high or ultra-high net worth.',
 'kpi', 'number', 3, 4, 2, 3,
 'SELECT COUNT(*),
          CONCAT(SUM(CASE WHEN segment IN (''HNW'', ''UHNW'') THEN 1 ELSE 0 END), '' HNW / UHNW'')
   FROM oi_customer', NULL,
 'All customers', 'customer',
 'SELECT * FROM oi_v_customer_row ORDER BY aum DESC, customer_id'),

('customers-by-segment', 'Customer', 20, 'Customers by segment',
 'Share of customers in each wealth segment.',
 'donut', 'number', 4, 8, 3, 6,
 'SELECT s.code, COUNT(*)
   FROM oi_customer c JOIN oi_segment s ON s.code = c.segment
   GROUP BY s.code, s.sort_order ORDER BY s.sort_order', NULL,
 'Customers', 'customer',
 'SELECT * FROM oi_v_customer_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR segment = :category
   ORDER BY aum DESC, customer_id'),

('customers-by-risk', 'Customer', 30, 'Customers by risk profile',
 'How many customers sit in each risk profile, from conservative to aggressive.',
 'bar', 'number', 4, 8, 3, 6,
 'SELECT r.code, COUNT(*)
   FROM oi_customer c JOIN oi_risk_profile r ON r.code = c.risk_profile
   GROUP BY r.code, r.sort_order ORDER BY r.sort_order', NULL,
 'Customers', 'customer',
 'SELECT * FROM oi_v_customer_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR risk_profile = :category
   ORDER BY aum DESC, customer_id'),

('top-customers', 'Customer', 40, 'Top 10 customers by AUM',
 'Largest customers by assets under management across all their accounts.',
 'table', NULL, 6, 8, 4, 6,
 'SELECT TOP 10 * FROM oi_v_customer_row ORDER BY aum DESC, customer_id', 'top-customers',
 'Customers by AUM', 'customer',
 'SELECT * FROM oi_v_customer_row ORDER BY aum DESC, customer_id'),

-- ---------- Account ----------
('active-accounts', 'Account', 50, 'Active accounts',
 'Accounts currently active, with dormant and closed counts.',
 'kpi', 'number', 3, 4, 2, 3,
 N'SELECT SUM(CASE WHEN status = ''Active'' THEN 1 ELSE 0 END),
          CONCAT(SUM(CASE WHEN status = ''Dormant'' THEN 1 ELSE 0 END), N'' dormant · '',
                 SUM(CASE WHEN status = ''Closed'' THEN 1 ELSE 0 END), '' closed'')
   FROM oi_account', NULL,
 'All accounts', 'account',
 'SELECT * FROM oi_v_account_row ORDER BY aum DESC, account_id'),

('accounts-by-type', 'Account', 60, 'Accounts by type',
 'Number of accounts of each type.',
 'bar', 'number', 4, 8, 3, 6,
 'SELECT t.code, COUNT(*)
   FROM oi_account a JOIN oi_account_type t ON t.code = a.account_type
   GROUP BY t.code, t.sort_order ORDER BY t.sort_order', NULL,
 'Accounts', 'account',
 'SELECT * FROM oi_v_account_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR account_type = :category
   ORDER BY aum DESC, account_id'),

('aum-by-account-type', 'Account', 70, 'AUM by account type',
 'How assets under management split across account types.',
 'donut', 'currency', 4, 8, 3, 6,
 'SELECT t.code, SUM(a.aum)
   FROM oi_v_account_row a JOIN oi_account_type t ON t.code = a.account_type
   GROUP BY t.code, t.sort_order ORDER BY t.sort_order', NULL,
 'Accounts', 'account',
 'SELECT * FROM oi_v_account_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR account_type = :category
   ORDER BY aum DESC, account_id'),

('recent-accounts', 'Account', 80, 'Recently opened accounts',
 'The 10 most recently opened accounts.',
 'table', NULL, 6, 8, 4, 6,
 'SELECT TOP 10 * FROM oi_v_account_row ORDER BY opened_date DESC, account_id', 'recent-accounts',
 'Accounts by opening date', 'account',
 'SELECT * FROM oi_v_account_row ORDER BY opened_date DESC, account_id'),

-- ---------- Portfolio ----------
('total-aum', 'Portfolio', 90, 'Total AUM',
 'Total market value of all holdings across every portfolio.',
 'kpi', 'currency', 3, 4, 2, 3,
 'SELECT (SELECT COALESCE(SUM(market_value), 0) FROM oi_holding),
          CONCAT((SELECT COUNT(*) FROM oi_portfolio), '' portfolios'')', NULL,
 'Portfolios by value', 'portfolio',
 'SELECT * FROM oi_v_portfolio_row ORDER BY market_value DESC, portfolio_id'),

('aum-trend', 'Portfolio', 100, 'AUM trend, last 12 months',
 'Total assets under management at each month end.',
 'line', 'currency', 6, 8, 4, 6,
 'SELECT CONCAT(CASE MONTH(month_start) WHEN 1 THEN ''Jan'' WHEN 2 THEN ''Feb'' WHEN 3 THEN ''Mar''
                 WHEN 4 THEN ''Apr'' WHEN 5 THEN ''May'' WHEN 6 THEN ''Jun'' WHEN 7 THEN ''Jul''
                 WHEN 8 THEN ''Aug'' WHEN 9 THEN ''Sep'' WHEN 10 THEN ''Oct'' WHEN 11 THEN ''Nov''
                 ELSE ''Dec'' END, '' '', RIGHT(CAST(YEAR(month_start) AS NVARCHAR(4)), 2)), total_aum
   FROM (SELECT TOP 12 * FROM oi_aum_monthly ORDER BY month_start DESC) last_months
   ORDER BY month_start', NULL,
 'Portfolios by value', 'portfolio',
 'SELECT * FROM oi_v_portfolio_row ORDER BY market_value DESC, portfolio_id'),

('aum-by-strategy', 'Portfolio', 110, 'AUM by strategy',
 'Portfolio market value grouped by investment strategy.',
 'bar', 'currency', 4, 8, 3, 6,
 'SELECT s.code, SUM(p.market_value)
   FROM oi_v_portfolio_row p JOIN oi_strategy s ON s.code = p.strategy
   GROUP BY s.code, s.sort_order ORDER BY s.sort_order', NULL,
 'Portfolios', 'portfolio',
 'SELECT * FROM oi_v_portfolio_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR strategy = :category
   ORDER BY market_value DESC, portfolio_id'),

-- ---------- Holdings ----------
('unrealized-pnl', 'Holdings', 120, 'Unrealized P&L',
 'Gain or loss on all open positions versus their average cost.',
 'kpi', 'signedCurrency', 3, 4, 2, 3,
 N'SELECT pnl,
          CONCAT(CASE WHEN pnl >= 0 THEN ''+'' ELSE N''−'' END,
                 CAST(CAST(ROUND(ABS(pnl * 100.0 / cost), 1) AS DECIMAL(18, 1)) AS NVARCHAR(30)), ''% on cost'')
   FROM (SELECT SUM(unrealized_pnl) AS pnl, SUM(quantity * avg_cost) AS cost FROM oi_holding) totals', NULL,
 'Holdings by P&L', 'holding',
 'SELECT * FROM oi_v_holding_row ORDER BY unrealized_pnl DESC, holding_id'),

('concentration-risk', 'Holdings', 130, 'Concentration alerts',
 'Portfolios where a single position is a larger share of the portfolio than the concentration limit allows.',
 'kpi', 'number', 3, 4, 2, 3,
 'SELECT (SELECT COUNT(*) FROM oi_v_concentrated_portfolio),
          CONCAT(''portfolios over '', CAST(CAST(setting_value AS FLOAT) * 100 AS INT), ''% in one position'')
   FROM app_setting WHERE setting_key = ''risk.concentration-limit''', NULL,
 'Concentrated portfolios', 'portfolio',
 'SELECT * FROM oi_v_portfolio_row
   WHERE portfolio_id IN (SELECT portfolio_id FROM oi_v_concentrated_portfolio)
   ORDER BY market_value DESC, portfolio_id'),

('asset-allocation', 'Holdings', 140, 'Asset allocation',
 'Market value of all holdings by asset class.',
 'donut', 'currency', 4, 8, 3, 6,
 'SELECT ac.code, SUM(h.market_value)
   FROM oi_holding h
   JOIN oi_instrument i ON i.instrument_id = h.instrument_id
   JOIN oi_asset_class ac ON ac.code = i.asset_class
   GROUP BY ac.code, ac.sort_order ORDER BY ac.sort_order', NULL,
 'Holdings', 'holding',
 'SELECT * FROM oi_v_holding_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR asset_class = :category
   ORDER BY market_value DESC, holding_id'),

('top-holdings', 'Holdings', 150, 'Top 10 holdings',
 'Instruments with the largest total market value across all portfolios.',
 'table', NULL, 6, 8, 4, 6,
 'SELECT TOP 10 * FROM oi_v_instrument_row ORDER BY exposure DESC, instrument_id', 'top-holdings',
 'Holdings by market value', 'holding',
 'SELECT * FROM oi_v_holding_row ORDER BY market_value DESC, holding_id'),

-- ---------- Instrument ----------
('exposure-by-sector', 'Instrument', 160, 'Exposure by sector',
 'Total market value held in each instrument sector.',
 'hbar', 'currency', 6, 8, 4, 6,
 'SELECT i.sector, SUM(h.market_value) AS exposure
   FROM oi_holding h JOIN oi_instrument i ON i.instrument_id = h.instrument_id
   GROUP BY i.sector ORDER BY exposure DESC', NULL,
 'Instruments', 'instrument',
 'SELECT * FROM oi_v_instrument_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR sector = :category
   ORDER BY exposure DESC, instrument_id'),

('price-movers', 'Instrument', 170, 'Biggest price movers today',
 'Instruments with the largest price change today, up or down.',
 'table', NULL, 6, 8, 4, 6,
 'SELECT TOP 10 * FROM oi_v_instrument_row ORDER BY ABS(day_change_pct) DESC, instrument_id', 'price-movers',
 'All instruments', 'instrument',
 'SELECT * FROM oi_v_instrument_row ORDER BY ABS(day_change_pct) DESC, instrument_id'),

('instrument-master', 'Instrument', 180, 'Instrument list',
 'Every instrument with price, sector and how much is held.',
 'table', NULL, 12, 9, 6, 6,
 'SELECT * FROM oi_v_instrument_row ORDER BY exposure DESC, instrument_id', 'instrument',
 'All instruments', 'instrument',
 'SELECT * FROM oi_v_instrument_row ORDER BY exposure DESC, instrument_id');

-- Customers by sector: how many customers hold each instrument sector; a click on a bar lists those customers with
-- their exposure to it. A customer holding several sectors counts in each, so the counts do not add up (additive = 0).
INSERT INTO ui_widget (widget_id, entity_code, sort_order, title, description, visual, value_format,
                    default_w, default_h, min_w, min_h, data_query, table_column_set,
                    detail_title, detail_column_set, detail_query, additive) VALUES
('customers-by-sector', 'Customer', 35, 'Customers by sector',
 'How many customers hold each instrument sector. Click a bar to see those customers and their exposure to it.',
 'hbar', 'number', 6, 8, 4, 6,
 'SELECT sector, COUNT(*) AS customers
   FROM oi_v_customer_sector_row
   GROUP BY sector ORDER BY customers DESC, sector', NULL,
 'Customers by sector', 'customer-sector',
 'SELECT * FROM oi_v_customer_sector_row
   WHERE CAST(:category AS NVARCHAR(100)) IS NULL OR sector = :category
   ORDER BY sector, exposure DESC, customer_id', 0);

--rollback DELETE FROM ui_widget;
