--liquibase formatted sql

--changeset omega-insights:table-widget-visual
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'WIDGET_VISUAL'
--comment: Visuals a widget can be drawn as. data_kind is the shape of the data a visual draws: kpi, category, series or table. default_w/h and min_w/h are the size of a new widget of that visual, in grid units.
CREATE TABLE widget_visual (
    code       VARCHAR(20) NOT NULL PRIMARY KEY,
    label      VARCHAR(40) NOT NULL,
    data_kind  VARCHAR(20) NOT NULL CHECK (data_kind IN ('kpi', 'category', 'series', 'table')),
    sort_order INT         NOT NULL,
    default_w  INT         DEFAULT 4 NOT NULL,
    default_h  INT         DEFAULT 8 NOT NULL,
    min_w      INT         DEFAULT 3 NOT NULL,
    min_h      INT         DEFAULT 6 NOT NULL
);

--rollback DROP TABLE widget_visual;
