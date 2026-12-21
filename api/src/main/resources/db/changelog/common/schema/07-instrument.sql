--liquibase formatted sql

--changeset omega-insights:table-instrument
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_INSTRUMENT'
--comment: Instruments that can be held: price, today's change, asset class and sector
CREATE TABLE oi_instrument (
    instrument_id  NVARCHAR(20)      NOT NULL PRIMARY KEY,
    ticker         NVARCHAR(20)      NOT NULL UNIQUE,
    name           NVARCHAR(200)     NOT NULL,
    asset_class    NVARCHAR(40)      NOT NULL REFERENCES oi_asset_class (code),
    sector         NVARCHAR(60)      NOT NULL,
    currency       NVARCHAR(3)       NOT NULL,
    price          FLOAT NOT NULL,
    day_change_pct FLOAT NOT NULL
);

--rollback DROP TABLE oi_instrument;
