--liquibase formatted sql

--changeset omega-insights:table-asset-class
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_ASSET_CLASS'
--comment: Instrument asset classes; sort_order is the order charts show them in
CREATE TABLE oi_asset_class (
    code       NVARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

--rollback DROP TABLE oi_asset_class;
