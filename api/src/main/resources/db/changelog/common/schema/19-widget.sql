--liquibase formatted sql

--changeset omega-insights:table-widget
--validCheckSum: ANY
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'UI_WIDGET'
--comment: The widget catalog. Each widget carries the SQL that produces its data and its detail records. A disabled widget (enabled = FALSE) is hidden from the catalog and from dashboards (its place on a dashboard is kept), and its data endpoints answer 404.
-- data_query returns, by visual's data_kind:
--   kpi:      one row: value, then an optional caption
--   category: label, value per row, in display order
--   series:   label, value per row, in time order
--   table:    the rows; columns come from table_column_set
-- detail_query returns the records behind the widget; it may use the :category parameter (null when unfiltered).
CREATE TABLE ui_widget (
    widget_id         VARCHAR(60)   NOT NULL PRIMARY KEY,
    title             VARCHAR(100)  NOT NULL,
    description       VARCHAR(300)  NOT NULL,
    entity_code       VARCHAR(40)   NOT NULL REFERENCES ui_widget_entity (code),
    visual            VARCHAR(20)   NOT NULL REFERENCES ui_widget_visual (code),
    value_format      VARCHAR(20)   REFERENCES ui_value_format (code),
    default_w         INT           NOT NULL,
    default_h         INT           NOT NULL,
    min_w             INT           NOT NULL,
    min_h             INT           NOT NULL,
    sort_order        INT           NOT NULL,
    data_query        VARCHAR(4000) NOT NULL,
    table_column_set  VARCHAR(40)   REFERENCES ui_column_set (column_set_id),
    detail_title      VARCHAR(100)  NOT NULL,
    detail_column_set VARCHAR(40)   NOT NULL REFERENCES ui_column_set (column_set_id),
    detail_query      VARCHAR(4000) NOT NULL,
    enabled           BOOLEAN       DEFAULT TRUE NOT NULL
);

-- Status of a KPI: the band with the highest from_value at or below the value applies (null = no lower bound).
CREATE TABLE ui_widget_status_band (
    widget_id  VARCHAR(60) NOT NULL REFERENCES ui_widget (widget_id),
    band_order INT         NOT NULL,
    from_value BIGINT,
    status     VARCHAR(20) NOT NULL REFERENCES ui_kpi_status (code),
    label      VARCHAR(60) NOT NULL,
    PRIMARY KEY (widget_id, band_order)
);

--rollback DROP TABLE ui_widget_status_band;
--rollback DROP TABLE ui_widget;

--changeset omega-insights:widget-additive
--comment: additive: the widget's category values add up to a meaningful total, so part-of-whole visuals (pie, donut, treemap, waffle, Pareto) suit it. Not so for averages, or when a record counts in several categories. Builder widgets take it from their aggregate (count and sum add up).
ALTER TABLE ui_widget ADD COLUMN additive BOOLEAN DEFAULT TRUE NOT NULL;

--rollback ALTER TABLE ui_widget DROP COLUMN additive;
