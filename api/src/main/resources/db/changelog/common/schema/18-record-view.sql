--liquibase formatted sql

--changeset omega-insights:table-record-view
--validCheckSum: ANY
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'UI_RECORD_VIEW'
--comment: Record views: one customer, account or instrument in full. A view has a header (one row, shown as labelled fields) and sections, each drawn like a widget; their queries take the record's id as :id. section_query returns what the visual's data_kind needs (see the widget table).
CREATE TABLE ui_record_view (
    code              VARCHAR(40)   NOT NULL PRIMARY KEY,
    entity_code       VARCHAR(40)   NOT NULL REFERENCES ui_widget_entity (code),
    title_column      VARCHAR(60)   NOT NULL,
    subtitle_column   VARCHAR(60),
    header_query      VARCHAR(4000) NOT NULL,
    header_column_set VARCHAR(40)   NOT NULL REFERENCES ui_column_set (column_set_id)
);

CREATE TABLE ui_record_view_section (
    view_code     VARCHAR(40)   NOT NULL REFERENCES ui_record_view (code),
    position      INT           NOT NULL,
    title         VARCHAR(100)  NOT NULL,
    visual        VARCHAR(20)   NOT NULL REFERENCES ui_widget_visual (code),
    value_format  VARCHAR(20)   REFERENCES ui_value_format (code),
    column_set    VARCHAR(40)   REFERENCES ui_column_set (column_set_id),
    section_query VARCHAR(4000) NOT NULL,
    PRIMARY KEY (view_code, position)
);

-- Column sets link to record views; column_set is created first (17-column-set.sql), so its links are tied here.
ALTER TABLE ui_column_set ADD CONSTRAINT fk_column_set_row_link_view FOREIGN KEY (row_link_view) REFERENCES ui_record_view (code);
ALTER TABLE ui_column_set_column ADD CONSTRAINT fk_column_set_column_link_view FOREIGN KEY (link_view) REFERENCES ui_record_view (code);

--rollback ALTER TABLE ui_column_set_column DROP CONSTRAINT fk_column_set_column_link_view;
--rollback ALTER TABLE ui_column_set DROP CONSTRAINT fk_column_set_row_link_view;
--rollback DROP TABLE ui_record_view_section;
--rollback DROP TABLE ui_record_view;
