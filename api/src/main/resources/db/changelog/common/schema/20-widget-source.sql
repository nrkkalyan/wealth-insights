--liquibase formatted sql

--changeset omega-insights:table-widget-source
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'WIDGET_SOURCE'
--comment: What a custom widget (widget builder) can read from: a view and its fields. view_name must be a plain identifier of a view or table. field_role: dimension (group by, filter), measure (aggregate), date (trend by month), attribute (table column only); every field can be a table column. link_view / row_link_view open record views as in column_set.
CREATE TABLE widget_source (
    code              VARCHAR(40)  NOT NULL PRIMARY KEY,
    label             VARCHAR(100) NOT NULL,
    record_noun       VARCHAR(40)  NOT NULL,
    entity_code       VARCHAR(40)  NOT NULL REFERENCES widget_entity (code),
    view_name         VARCHAR(60)  NOT NULL,
    detail_title      VARCHAR(100) NOT NULL,
    detail_column_set VARCHAR(40)  NOT NULL REFERENCES column_set (column_set_id),
    detail_order      VARCHAR(60)  NOT NULL,
    sort_order        INT          NOT NULL,
    row_link_view     VARCHAR(40)  REFERENCES record_view (code),
    row_link_key      VARCHAR(60)
);

CREATE TABLE widget_source_field (
    source_code  VARCHAR(40)  NOT NULL REFERENCES widget_source (code),
    column_name  VARCHAR(60)  NOT NULL,
    label        VARCHAR(100) NOT NULL,
    field_role   VARCHAR(20)  NOT NULL CHECK (field_role IN ('dimension', 'measure', 'date', 'attribute')),
    value_format VARCHAR(20)  CHECK (value_format IN
                     ('currency', 'signedCurrency', 'number', 'percent', 'signedPercent', 'text', 'date')),
    sort_order   INT          NOT NULL,
    link_view    VARCHAR(40)  REFERENCES record_view (code),
    link_key     VARCHAR(60),
    PRIMARY KEY (source_code, column_name)
);

--rollback DROP TABLE widget_source_field;
--rollback DROP TABLE widget_source;
