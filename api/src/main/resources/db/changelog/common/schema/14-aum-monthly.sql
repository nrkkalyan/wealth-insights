--liquibase formatted sql

--changeset omega-insights:table-aum-monthly
--comment: Month-end total assets under management, for the trend widget
CREATE TABLE oi_aum_monthly (
    month_start DATE   NOT NULL PRIMARY KEY,
    total_aum   BIGINT NOT NULL
);

--rollback DROP TABLE oi_aum_monthly;
