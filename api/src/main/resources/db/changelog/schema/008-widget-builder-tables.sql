--liquibase formatted sql

--changeset omega-insights:schema-widget-builder-tables
--comment: The widget builder. Custom widgets are built from a source (a view), its fields and an aggregate; the server writes their SQL from these rows only, so nothing typed on the page ends up as SQL.

-- Default and minimum size of a new widget of each visual, in grid units.
ALTER TABLE widget_visual ADD COLUMN default_w INT DEFAULT 4 NOT NULL;
ALTER TABLE widget_visual ADD COLUMN default_h INT DEFAULT 8 NOT NULL;
ALTER TABLE widget_visual ADD COLUMN min_w INT DEFAULT 3 NOT NULL;
ALTER TABLE widget_visual ADD COLUMN min_h INT DEFAULT 6 NOT NULL;

-- What a custom widget can read from. view_name must be a plain identifier of a view or table.
CREATE TABLE widget_source (
    code              VARCHAR(40)  NOT NULL PRIMARY KEY,
    label             VARCHAR(100) NOT NULL,
    record_noun       VARCHAR(40)  NOT NULL,
    entity_code       VARCHAR(40)  NOT NULL REFERENCES widget_entity (code),
    view_name         VARCHAR(60)  NOT NULL,
    detail_title      VARCHAR(100) NOT NULL,
    detail_column_set VARCHAR(40)  NOT NULL REFERENCES column_set (column_set_id),
    detail_order      VARCHAR(60)  NOT NULL,
    sort_order        INT          NOT NULL
);

-- field_role: dimension (group by, filter), measure (aggregate), date (trend by month), attribute (table column only).
-- Every field can be a table column.
CREATE TABLE widget_source_field (
    source_code  VARCHAR(40)  NOT NULL REFERENCES widget_source (code),
    column_name  VARCHAR(60)  NOT NULL,
    label        VARCHAR(100) NOT NULL,
    field_role   VARCHAR(20)  NOT NULL CHECK (field_role IN ('dimension', 'measure', 'date', 'attribute')),
    value_format VARCHAR(20)  CHECK (value_format IN
                     ('currency', 'signedCurrency', 'number', 'percent', 'signedPercent', 'text', 'date')),
    sort_order   INT          NOT NULL,
    PRIMARY KEY (source_code, column_name)
);

-- sql_function is the SQL aggregate; needs_field false means it counts records.
CREATE TABLE widget_aggregate (
    code         VARCHAR(20) NOT NULL PRIMARY KEY,
    label        VARCHAR(60) NOT NULL,
    sql_function VARCHAR(20) NOT NULL CHECK (sql_function IN ('COUNT', 'SUM', 'AVG', 'MIN', 'MAX')),
    needs_field  BOOLEAN     NOT NULL,
    sort_order   INT         NOT NULL
);

-- How a custom widget was built; the widget row holds the SQL written from it. table_columns is a comma-separated list.
CREATE TABLE widget_builder_spec (
    widget_id      VARCHAR(60)  NOT NULL PRIMARY KEY REFERENCES widget (widget_id),
    source_code    VARCHAR(40)  NOT NULL REFERENCES widget_source (code),
    aggregate_code VARCHAR(20)  REFERENCES widget_aggregate (code),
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

--rollback DROP TABLE widget_builder_spec;
--rollback DROP TABLE widget_aggregate;
--rollback DROP TABLE widget_source_field;
--rollback DROP TABLE widget_source;
--rollback ALTER TABLE widget_visual DROP COLUMN min_h;
--rollback ALTER TABLE widget_visual DROP COLUMN min_w;
--rollback ALTER TABLE widget_visual DROP COLUMN default_h;
--rollback ALTER TABLE widget_visual DROP COLUMN default_w;
