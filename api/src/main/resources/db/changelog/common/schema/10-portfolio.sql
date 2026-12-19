--liquibase formatted sql

--changeset omega-insights:table-portfolio
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_PORTFOLIO'
--comment: Portfolios held in accounts. Their totals are in oi_v_portfolio_row, in 14-investment-views.sql
CREATE TABLE oi_portfolio (
    portfolio_id   VARCHAR(20)  NOT NULL PRIMARY KEY,
    account_id     VARCHAR(20)  NOT NULL REFERENCES oi_account (account_id),
    name           VARCHAR(200) NOT NULL,
    strategy       VARCHAR(40)  NOT NULL REFERENCES oi_strategy (code),
    benchmark      VARCHAR(100) NOT NULL,
    inception_date DATE         NOT NULL
);

CREATE INDEX ix_portfolio_account ON oi_portfolio (account_id);

--rollback DROP TABLE oi_portfolio;
