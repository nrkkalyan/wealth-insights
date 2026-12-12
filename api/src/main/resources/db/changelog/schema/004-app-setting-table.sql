--liquibase formatted sql

--changeset omega-insights:schema-app-setting
--comment: Application settings; the public ones are served to the web page by GET /api/settings
CREATE TABLE app_setting (
    setting_key   VARCHAR(100) NOT NULL PRIMARY KEY,
    setting_value VARCHAR(500) NOT NULL,
    public_value  BOOLEAN      NOT NULL,
    description   VARCHAR(300)
);

-- Portfolios where one position is more than the concentration limit of the portfolio's value.
-- Depends on app_setting, so it is created here rather than with the other views.
CREATE VIEW v_concentrated_portfolio AS
SELECT p.portfolio_id
FROM v_portfolio_row p
WHERE p.market_value > 0
  AND EXISTS (SELECT 1
              FROM holding h
              JOIN app_setting s ON s.setting_key = 'risk.concentration-limit'
              WHERE h.portfolio_id = p.portfolio_id
                AND CAST(h.market_value AS DOUBLE PRECISION) / p.market_value
                    > CAST(s.setting_value AS DOUBLE PRECISION));

--rollback DROP VIEW v_concentrated_portfolio;
--rollback DROP TABLE app_setting;
