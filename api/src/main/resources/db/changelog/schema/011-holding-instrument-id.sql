--liquibase formatted sql

--changeset omega-insights:schema-holding-instrument-id
--comment: Holdings also carry their instrument's id, so instrument cells can open the instrument view.
CREATE OR REPLACE VIEW v_holding_row AS
SELECT h.holding_id,
       COALESCE(p.name, h.portfolio_id) AS portfolio,
       COALESCE(c.name, '')             AS customer,
       COALESCE(i.ticker, '')           AS ticker,
       COALESCE(i.name, '')             AS instrument,
       COALESCE(i.asset_class, '')      AS asset_class,
       h.quantity,
       h.market_value,
       h.unrealized_pnl,
       h.portfolio_id,
       p.account_id,
       a.customer_id,
       h.instrument_id
FROM holding h
LEFT JOIN portfolio p ON p.portfolio_id = h.portfolio_id
LEFT JOIN account a ON a.account_id = p.account_id
LEFT JOIN customer c ON c.customer_id = a.customer_id
LEFT JOIN instrument i ON i.instrument_id = h.instrument_id;
