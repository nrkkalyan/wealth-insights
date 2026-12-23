--liquibase formatted sql

--changeset omega-insights:table-widget-source
--comment: What a custom widget (widget builder) can read from: a view and its fields. view_name must be a plain identifier of a view or table. field_role: dimension (group by, filter), measure (aggregate), date (trend by month), attribute (table column only); every field can be a table column. link_view / row_link_view open record views as in column_set. synonyms: other words for a source or a field, comma-separated, besides its label; the chat assistant understands them (e.g. "client" for customers, "rm" for relationship manager), and they are sent to the AI endpoint. Admins edit them on the page where widget admin is on.
CREATE TABLE ui_widget_source (
    code              NVARCHAR(40)  NOT NULL PRIMARY KEY,
    label             NVARCHAR(100) NOT NULL,
    record_noun       NVARCHAR(40)  NOT NULL,
    entity_code       NVARCHAR(40)  NOT NULL REFERENCES ui_widget_entity (code),
    view_name         NVARCHAR(60)  NOT NULL,
    detail_title      NVARCHAR(100) NOT NULL,
    detail_column_set NVARCHAR(40)  NOT NULL REFERENCES ui_column_set (column_set_id),
    detail_order      NVARCHAR(60)  NOT NULL,
    sort_order        INT          NOT NULL,
    row_link_view     NVARCHAR(40)  REFERENCES ui_record_view (code),
    row_link_key      NVARCHAR(60),
    synonyms          NVARCHAR(300)
);

CREATE TABLE ui_widget_source_field (
    source_code  NVARCHAR(40)  NOT NULL REFERENCES ui_widget_source (code),
    column_name  NVARCHAR(60)  NOT NULL,
    label        NVARCHAR(100) NOT NULL,
    field_role   NVARCHAR(20)  NOT NULL CHECK (field_role IN ('dimension', 'measure', 'date', 'attribute')),
    value_format NVARCHAR(20)  REFERENCES ui_value_format (code),
    sort_order   INT          NOT NULL,
    link_view    NVARCHAR(40)  REFERENCES ui_record_view (code),
    link_key     NVARCHAR(60),
    synonyms     NVARCHAR(300),
    PRIMARY KEY (source_code, column_name)
);

--rollback DROP TABLE ui_widget_source_field;
--rollback DROP TABLE ui_widget_source;

