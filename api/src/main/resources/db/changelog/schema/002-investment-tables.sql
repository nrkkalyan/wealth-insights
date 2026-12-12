--liquibase formatted sql

--changeset omega-insights:schema-investment-tables
--comment: Customers, their accounts and portfolios, the instruments held and the positions
CREATE TABLE instrument (
    instrument_id  VARCHAR(20)      NOT NULL PRIMARY KEY,
    ticker         VARCHAR(20)      NOT NULL UNIQUE,
    name           VARCHAR(200)     NOT NULL,
    asset_class    VARCHAR(40)      NOT NULL REFERENCES asset_class (code),
    sector         VARCHAR(60)      NOT NULL,
    currency       VARCHAR(3)       NOT NULL,
    price          DOUBLE PRECISION NOT NULL,
    day_change_pct DOUBLE PRECISION NOT NULL
);

CREATE TABLE customer (
    customer_id          VARCHAR(20)  NOT NULL PRIMARY KEY,
    name                 VARCHAR(200) NOT NULL,
    segment              VARCHAR(40)  NOT NULL REFERENCES segment (code),
    risk_profile         VARCHAR(40)  NOT NULL REFERENCES risk_profile (code),
    country              VARCHAR(100) NOT NULL,
    relationship_manager VARCHAR(200) NOT NULL,
    onboarded_date       DATE         NOT NULL
);

CREATE TABLE account (
    account_id   VARCHAR(20) NOT NULL PRIMARY KEY,
    customer_id  VARCHAR(20) NOT NULL REFERENCES customer (customer_id),
    account_type VARCHAR(40) NOT NULL REFERENCES account_type (code),
    currency     VARCHAR(3)  NOT NULL,
    status       VARCHAR(40) NOT NULL REFERENCES account_status (code),
    opened_date  DATE        NOT NULL
);
CREATE INDEX ix_account_customer ON account (customer_id);

CREATE TABLE portfolio (
    portfolio_id   VARCHAR(20)  NOT NULL PRIMARY KEY,
    account_id     VARCHAR(20)  NOT NULL REFERENCES account (account_id),
    name           VARCHAR(200) NOT NULL,
    strategy       VARCHAR(40)  NOT NULL REFERENCES strategy (code),
    benchmark      VARCHAR(100) NOT NULL,
    inception_date DATE         NOT NULL
);
CREATE INDEX ix_portfolio_account ON portfolio (account_id);

CREATE TABLE holding (
    holding_id     VARCHAR(20)      NOT NULL PRIMARY KEY,
    portfolio_id   VARCHAR(20)      NOT NULL REFERENCES portfolio (portfolio_id),
    instrument_id  VARCHAR(20)      NOT NULL REFERENCES instrument (instrument_id),
    quantity       BIGINT           NOT NULL,
    avg_cost       DOUBLE PRECISION NOT NULL,
    market_value   BIGINT           NOT NULL,
    unrealized_pnl BIGINT           NOT NULL
);
CREATE INDEX ix_holding_portfolio ON holding (portfolio_id);
CREATE INDEX ix_holding_instrument ON holding (instrument_id);

-- Month-end total assets under management, for the trend widget.
CREATE TABLE aum_monthly (
    month_start DATE   NOT NULL PRIMARY KEY,
    total_aum   BIGINT NOT NULL
);

--rollback DROP TABLE aum_monthly;
--rollback DROP TABLE holding;
--rollback DROP TABLE portfolio;
--rollback DROP TABLE account;
--rollback DROP TABLE customer;
--rollback DROP TABLE instrument;
