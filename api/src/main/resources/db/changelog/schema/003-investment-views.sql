--liquibase formatted sql

--changeset omega-insights:schema-investment-views
--comment: One row per record with the totals the widgets show; widget queries select from these
CREATE VIEW v_portfolio_row AS
SELECT p.portfolio_id,
       p.account_id,
       p.name,
       COALESCE(c.name, '')                                                       AS customer,
       p.strategy,
       p.benchmark,
       p.inception_date,
       (SELECT COUNT(*) FROM holding h WHERE h.portfolio_id = p.portfolio_id)     AS positions,
       (SELECT COALESCE(SUM(h.market_value), 0) FROM holding h
         WHERE h.portfolio_id = p.portfolio_id)                                   AS market_value
FROM portfolio p
LEFT JOIN account a ON a.account_id = p.account_id
LEFT JOIN customer c ON c.customer_id = a.customer_id;

CREATE VIEW v_account_row AS
SELECT a.account_id,
       a.customer_id,
       COALESCE(c.name, a.customer_id)                                            AS customer,
       a.account_type,
       a.currency,
       a.status,
       a.opened_date,
       (SELECT COALESCE(SUM(p.market_value), 0) FROM v_portfolio_row p
         WHERE p.account_id = a.account_id)                                       AS aum
FROM account a
LEFT JOIN customer c ON c.customer_id = a.customer_id;

CREATE VIEW v_customer_row AS
SELECT c.customer_id,
       c.name,
       c.segment,
       c.risk_profile,
       c.country,
       c.relationship_manager,
       c.onboarded_date,
       (SELECT COUNT(*) FROM account a WHERE a.customer_id = c.customer_id)       AS accounts,
       (SELECT COALESCE(SUM(a.aum), 0) FROM v_account_row a
         WHERE a.customer_id = c.customer_id)                                     AS aum
FROM customer c;

CREATE VIEW v_holding_row AS
SELECT h.holding_id,
       COALESCE(p.name, h.portfolio_id) AS portfolio,
       COALESCE(c.name, '')             AS customer,
       COALESCE(i.ticker, '')           AS ticker,
       COALESCE(i.name, '')             AS instrument,
       COALESCE(i.asset_class, '')      AS asset_class,
       h.quantity,
       h.market_value,
       h.unrealized_pnl
FROM holding h
LEFT JOIN portfolio p ON p.portfolio_id = h.portfolio_id
LEFT JOIN account a ON a.account_id = p.account_id
LEFT JOIN customer c ON c.customer_id = a.customer_id
LEFT JOIN instrument i ON i.instrument_id = h.instrument_id;

CREATE VIEW v_instrument_row AS
SELECT i.instrument_id,
       i.ticker,
       i.name,
       i.asset_class,
       i.sector,
       i.currency,
       i.price,
       i.day_change_pct,
       (SELECT COUNT(*) FROM holding h WHERE h.instrument_id = i.instrument_id)   AS holders,
       (SELECT COALESCE(SUM(h.market_value), 0) FROM holding h
         WHERE h.instrument_id = i.instrument_id)                                 AS exposure
FROM instrument i;

--rollback DROP VIEW v_instrument_row;
--rollback DROP VIEW v_holding_row;
--rollback DROP VIEW v_customer_row;
--rollback DROP VIEW v_account_row;
--rollback DROP VIEW v_portfolio_row;
