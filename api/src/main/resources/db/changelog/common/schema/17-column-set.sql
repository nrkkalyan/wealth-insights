--liquibase formatted sql

--changeset omega-insights:table-column-set
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'COLUMN_SET'
--comment: Column lists of table widgets, details and record views. column_key is the camelCase form of the query's snake_case column name (market_value -> marketValue). A cell links to record view link_view, opened with the row's link_key value; a row opens row_link_view with its row_link_key value. Their foreign keys to record_view are added in 18-record-view.sql, which needs column_set first.
CREATE TABLE column_set (
    column_set_id VARCHAR(40)  NOT NULL PRIMARY KEY,
    description   VARCHAR(200) NOT NULL,
    row_link_view VARCHAR(40),
    row_link_key  VARCHAR(60)
);

CREATE TABLE column_set_column (
    column_set_id VARCHAR(40)  NOT NULL REFERENCES column_set (column_set_id),
    position      INT          NOT NULL,
    column_key    VARCHAR(60)  NOT NULL,
    header        VARCHAR(100) NOT NULL,
    value_format  VARCHAR(20)  CHECK (value_format IN
                      ('currency', 'signedCurrency', 'number', 'percent', 'signedPercent', 'text', 'date')),
    link_view     VARCHAR(40),
    link_key      VARCHAR(60),
    PRIMARY KEY (column_set_id, position)
);

--rollback DROP TABLE column_set_column;
--rollback DROP TABLE column_set;
