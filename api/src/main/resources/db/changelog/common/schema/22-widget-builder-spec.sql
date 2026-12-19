--liquibase formatted sql

--changeset omega-insights:table-widget-builder-spec
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'UI_WIDGET_BUILDER_SPEC'
--comment: How a custom widget was built; the widget row holds the SQL written from it. table_columns is a comma-separated list. The server writes the SQL from these rows only, so nothing typed on the page ends up as SQL.
CREATE TABLE ui_widget_builder_spec (
    widget_id      VARCHAR(60)  NOT NULL PRIMARY KEY REFERENCES ui_widget (widget_id),
    source_code    VARCHAR(40)  NOT NULL REFERENCES ui_widget_source (code),
    aggregate_code VARCHAR(20)  REFERENCES ui_widget_aggregate (code),
    measure_field  VARCHAR(60),
    group_field    VARCHAR(60),
    date_field     VARCHAR(60),
    filter_field   VARCHAR(60),
    filter_value   VARCHAR(200),
    table_columns  VARCHAR(1000),
    sort_field     VARCHAR(60),
    sort_desc      BOOLEAN      DEFAULT TRUE NOT NULL,
    row_limit      INT
);

--rollback DROP TABLE ui_widget_builder_spec;
