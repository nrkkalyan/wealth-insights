--liquibase formatted sql

--changeset omega-insights:schema-widget-tables
--comment: The widget catalog. Each widget carries the SQL that produces its data and its detail records.
CREATE TABLE widget_entity (
    code       VARCHAR(40) NOT NULL PRIMARY KEY,
    sort_order INT         NOT NULL
);

-- data_kind is the shape of the data a visual draws: kpi, category, series or table.
CREATE TABLE widget_visual (
    code       VARCHAR(20) NOT NULL PRIMARY KEY,
    label      VARCHAR(40) NOT NULL,
    data_kind  VARCHAR(20) NOT NULL CHECK (data_kind IN ('kpi', 'category', 'series', 'table')),
    sort_order INT         NOT NULL
);

CREATE TABLE column_set (
    column_set_id VARCHAR(40)  NOT NULL PRIMARY KEY,
    description   VARCHAR(200) NOT NULL
);

-- column_key is the camelCase form of the query's snake_case column name (market_value -> marketValue).
CREATE TABLE column_set_column (
    column_set_id VARCHAR(40)  NOT NULL REFERENCES column_set (column_set_id),
    position      INT          NOT NULL,
    column_key    VARCHAR(60)  NOT NULL,
    header        VARCHAR(100) NOT NULL,
    value_format  VARCHAR(20)  CHECK (value_format IN
                      ('currency', 'signedCurrency', 'number', 'percent', 'signedPercent', 'text', 'date')),
    PRIMARY KEY (column_set_id, position)
);

-- data_query returns, by visual's data_kind:
--   kpi:      one row: value, then an optional caption
--   category: label, value per row, in display order
--   series:   label, value per row, in time order
--   table:    the rows; columns come from table_column_set
-- detail_query returns the records behind the widget; it may use the :category parameter (null when unfiltered).
CREATE TABLE widget (
    widget_id         VARCHAR(60)   NOT NULL PRIMARY KEY,
    title             VARCHAR(100)  NOT NULL,
    description       VARCHAR(300)  NOT NULL,
    entity_code       VARCHAR(40)   NOT NULL REFERENCES widget_entity (code),
    visual            VARCHAR(20)   NOT NULL REFERENCES widget_visual (code),
    value_format      VARCHAR(20)   CHECK (value_format IN
                          ('currency', 'signedCurrency', 'number', 'percent', 'signedPercent', 'text', 'date')),
    default_w         INT           NOT NULL,
    default_h         INT           NOT NULL,
    min_w             INT           NOT NULL,
    min_h             INT           NOT NULL,
    sort_order        INT           NOT NULL,
    data_query        VARCHAR(4000) NOT NULL,
    table_column_set  VARCHAR(40)   REFERENCES column_set (column_set_id),
    detail_title      VARCHAR(100)  NOT NULL,
    detail_column_set VARCHAR(40)   NOT NULL REFERENCES column_set (column_set_id),
    detail_query      VARCHAR(4000) NOT NULL
);

-- Status of a KPI: the band with the highest from_value at or below the value applies (null = no lower bound).
CREATE TABLE widget_status_band (
    widget_id  VARCHAR(60) NOT NULL REFERENCES widget (widget_id),
    band_order INT         NOT NULL,
    from_value BIGINT,
    status     VARCHAR(20) NOT NULL CHECK (status IN ('good', 'warning', 'critical')),
    label      VARCHAR(60) NOT NULL,
    PRIMARY KEY (widget_id, band_order)
);

--rollback DROP TABLE widget_status_band;
--rollback DROP TABLE widget;
--rollback DROP TABLE column_set_column;
--rollback DROP TABLE column_set;
--rollback DROP TABLE widget_visual;
--rollback DROP TABLE widget_entity;
