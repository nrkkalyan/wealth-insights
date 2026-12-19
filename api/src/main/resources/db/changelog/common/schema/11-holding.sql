--liquibase formatted sql

--changeset omega-insights:table-holding
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_HOLDING'
--comment: Positions: an instrument held in a portfolio
CREATE TABLE oi_holding (
    holding_id     VARCHAR(20)      NOT NULL PRIMARY KEY,
    portfolio_id   VARCHAR(20)      NOT NULL REFERENCES oi_portfolio (portfolio_id),
    instrument_id  VARCHAR(20)      NOT NULL REFERENCES oi_instrument (instrument_id),
    quantity       BIGINT           NOT NULL,
    avg_cost       DOUBLE PRECISION NOT NULL,
    market_value   BIGINT           NOT NULL,
    unrealized_pnl BIGINT           NOT NULL
);

CREATE INDEX ix_holding_portfolio ON oi_holding (portfolio_id);
CREATE INDEX ix_holding_instrument ON oi_holding (instrument_id);

--rollback DROP TABLE oi_holding;

--changeset omega-insights:view-holding-row runOnChange:true
--comment: One row per holding with its portfolio, customer and instrument (names and ids, so cells can open those records) and the instrument's sector
CREATE OR REPLACE VIEW oi_v_holding_row AS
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
       h.instrument_id,
       COALESCE(i.sector, '')           AS sector
FROM oi_holding h
LEFT JOIN oi_portfolio p ON p.portfolio_id = h.portfolio_id
LEFT JOIN oi_account a ON a.account_id = p.account_id
LEFT JOIN oi_customer c ON c.customer_id = a.customer_id
LEFT JOIN oi_instrument i ON i.instrument_id = h.instrument_id;

--rollback DROP VIEW oi_v_holding_row;
