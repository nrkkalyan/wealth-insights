--liquibase formatted sql

--changeset omega-insights:table-widget-aggregate
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'UI_WIDGET_AGGREGATE'
--comment: Aggregates the widget builder offers. sql_function is the SQL aggregate; needs_field false means it counts records.
CREATE TABLE ui_widget_aggregate (
    code         VARCHAR(20) NOT NULL PRIMARY KEY,
    label        VARCHAR(60) NOT NULL,
    sql_function VARCHAR(20) NOT NULL CHECK (sql_function IN ('COUNT', 'SUM', 'AVG', 'MIN', 'MAX')),
    needs_field  BOOLEAN     NOT NULL,
    sort_order   INT         NOT NULL
);

--rollback DROP TABLE ui_widget_aggregate;
