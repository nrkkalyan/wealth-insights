--liquibase formatted sql

--changeset omega-insights:table-aum-monthly
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'AUM_MONTHLY'
--comment: Month-end total assets under management, for the trend widget
CREATE TABLE aum_monthly (
    month_start DATE   NOT NULL PRIMARY KEY,
    total_aum   BIGINT NOT NULL
);

--rollback DROP TABLE aum_monthly;
