--liquibase formatted sql

--changeset omega-insights:table-customer
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_CUSTOMER'
--comment: Customers. Their totals (accounts, AUM) are in oi_v_customer_row, in 14-investment-views.sql
CREATE TABLE oi_customer (
    customer_id          NVARCHAR(20)  NOT NULL PRIMARY KEY,
    name                 NVARCHAR(200) NOT NULL,
    segment              NVARCHAR(40)  NOT NULL REFERENCES oi_segment (code),
    risk_profile         NVARCHAR(40)  NOT NULL REFERENCES oi_risk_profile (code),
    country              NVARCHAR(100) NOT NULL,
    relationship_manager NVARCHAR(200) NOT NULL,
    onboarded_date       DATE         NOT NULL
);

--rollback DROP TABLE oi_customer;
