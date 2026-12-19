--liquibase formatted sql

-- Views that read several investment tables and total up holdings, so they come after all the tables they read.
-- The other views live with their table (oi_v_holding_row in 11-holding.sql).

--changeset omega-insights:view-portfolio-row runOnChange:true
--comment: One row per portfolio with its customer, number of positions and market value
CREATE OR REPLACE VIEW oi_v_portfolio_row AS
SELECT p.portfolio_id,
       p.account_id,
       p.name,
       COALESCE(c.name, '')                                                       AS customer,
       p.strategy,
       p.benchmark,
       p.inception_date,
       (SELECT COUNT(*) FROM oi_holding h WHERE h.portfolio_id = p.portfolio_id)     AS positions,
       (SELECT COALESCE(SUM(h.market_value), 0) FROM oi_holding h
         WHERE h.portfolio_id = p.portfolio_id)                                   AS market_value
FROM oi_portfolio p
LEFT JOIN oi_account a ON a.account_id = p.account_id
LEFT JOIN oi_customer c ON c.customer_id = a.customer_id;

--rollback DROP VIEW oi_v_portfolio_row;

--changeset omega-insights:view-account-row runOnChange:true
--comment: One row per account with its customer and AUM (the market value of its portfolios)
CREATE OR REPLACE VIEW oi_v_account_row AS
SELECT a.account_id,
       a.customer_id,
       COALESCE(c.name, a.customer_id)                                            AS customer,
       a.account_type,
       a.currency,
       a.status,
       a.opened_date,
       (SELECT COALESCE(SUM(p.market_value), 0) FROM oi_v_portfolio_row p
         WHERE p.account_id = a.account_id)                                       AS aum
FROM oi_account a
LEFT JOIN oi_customer c ON c.customer_id = a.customer_id;

--rollback DROP VIEW oi_v_account_row;

--changeset omega-insights:view-customer-row runOnChange:true
--comment: One row per customer with their number of accounts and AUM
CREATE OR REPLACE VIEW oi_v_customer_row AS
SELECT c.customer_id,
       c.name,
       c.segment,
       c.risk_profile,
       c.country,
       c.relationship_manager,
       c.onboarded_date,
       (SELECT COUNT(*) FROM oi_account a WHERE a.customer_id = c.customer_id)       AS accounts,
       (SELECT COALESCE(SUM(a.aum), 0) FROM oi_v_account_row a
         WHERE a.customer_id = c.customer_id)                                     AS aum
FROM oi_customer c;

--rollback DROP VIEW oi_v_customer_row;

--changeset omega-insights:view-instrument-row runOnChange:true
--comment: One row per instrument with how many hold it and the market value held (exposure)
CREATE OR REPLACE VIEW oi_v_instrument_row AS
SELECT i.instrument_id,
       i.ticker,
       i.name,
       i.asset_class,
       i.sector,
       i.currency,
       i.price,
       i.day_change_pct,
       (SELECT COUNT(*) FROM oi_holding h WHERE h.instrument_id = i.instrument_id)   AS holders,
       (SELECT COALESCE(SUM(h.market_value), 0) FROM oi_holding h
         WHERE h.instrument_id = i.instrument_id)                                 AS exposure
FROM oi_instrument i;

--rollback DROP VIEW oi_v_instrument_row;

--changeset omega-insights:view-customer-sector-row runOnChange:true
--comment: What each customer holds per instrument sector: one row per customer and sector they hold, with the share of the customer's holdings that sector makes up. A customer holding several sectors has several rows.
CREATE OR REPLACE VIEW oi_v_customer_sector_row AS
SELECT x.customer_id,
       x.customer,
       x.segment,
       x.sector,
       x.holdings,
       x.exposure,
       CASE WHEN t.total = 0 THEN 0 ELSE ROUND(100.0 * x.exposure / t.total, 1) END AS share
FROM (SELECT c.customer_id, c.name AS customer, c.segment, i.sector,
             COUNT(*) AS holdings, SUM(h.market_value) AS exposure
      FROM oi_holding h
      JOIN oi_portfolio p ON p.portfolio_id = h.portfolio_id
      JOIN oi_account a ON a.account_id = p.account_id
      JOIN oi_customer c ON c.customer_id = a.customer_id
      JOIN oi_instrument i ON i.instrument_id = h.instrument_id
      GROUP BY c.customer_id, c.name, c.segment, i.sector) x
JOIN (SELECT a.customer_id, SUM(h.market_value) AS total
      FROM oi_holding h
      JOIN oi_portfolio p ON p.portfolio_id = h.portfolio_id
      JOIN oi_account a ON a.account_id = p.account_id
      GROUP BY a.customer_id) t ON t.customer_id = x.customer_id;

--rollback DROP VIEW oi_v_customer_sector_row;

--changeset omega-insights:view-concentrated-portfolio runOnChange:true
--comment: Portfolios where one position is more than the concentration limit (app_setting risk.concentration-limit) of the portfolio's value
CREATE OR REPLACE VIEW oi_v_concentrated_portfolio AS
SELECT p.portfolio_id
FROM oi_v_portfolio_row p
WHERE p.market_value > 0
  AND EXISTS (SELECT 1
              FROM oi_holding h
              JOIN app_setting s ON s.setting_key = 'risk.concentration-limit'
              WHERE h.portfolio_id = p.portfolio_id
                AND CAST(h.market_value AS DOUBLE PRECISION) / p.market_value
                    > CAST(s.setting_value AS DOUBLE PRECISION));

--rollback DROP VIEW oi_v_concentrated_portfolio;
