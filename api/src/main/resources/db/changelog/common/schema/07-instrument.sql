--liquibase formatted sql

--changeset omega-insights:table-instrument
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'OI_INSTRUMENT'
--comment: Instruments that can be held: price, today's change, asset class and sector
CREATE TABLE oi_instrument (
    instrument_id  VARCHAR(20)      NOT NULL PRIMARY KEY,
    ticker         VARCHAR(20)      NOT NULL UNIQUE,
    name           VARCHAR(200)     NOT NULL,
    asset_class    VARCHAR(40)      NOT NULL REFERENCES oi_asset_class (code),
    sector         VARCHAR(60)      NOT NULL,
    currency       VARCHAR(3)       NOT NULL,
    price          DOUBLE PRECISION NOT NULL,
    day_change_pct DOUBLE PRECISION NOT NULL
);

--rollback DROP TABLE oi_instrument;
