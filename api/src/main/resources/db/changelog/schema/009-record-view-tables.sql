--liquibase formatted sql

--changeset omega-insights:schema-record-view-tables
--comment: Record views: one customer or account in full. A view has a header (one row, shown as labelled fields) and sections, each drawn like a widget. Their queries take the record's id as :id. Table columns can link to a record view.
CREATE TABLE record_view (
    code              VARCHAR(40)   NOT NULL PRIMARY KEY,
    entity_code       VARCHAR(40)   NOT NULL REFERENCES widget_entity (code),
    title_column      VARCHAR(60)   NOT NULL,
    subtitle_column   VARCHAR(60),
    header_query      VARCHAR(4000) NOT NULL,
    header_column_set VARCHAR(40)   NOT NULL REFERENCES column_set (column_set_id)
);

-- section_query returns what the visual's data_kind needs (see the widget table); tables take their columns from column_set.
CREATE TABLE record_view_section (
    view_code     VARCHAR(40)   NOT NULL REFERENCES record_view (code),
    position      INT           NOT NULL,
    title         VARCHAR(100)  NOT NULL,
    visual        VARCHAR(20)   NOT NULL REFERENCES widget_visual (code),
    value_format  VARCHAR(20)   CHECK (value_format IN
                      ('currency', 'signedCurrency', 'number', 'percent', 'signedPercent', 'text', 'date')),
    column_set    VARCHAR(40)   REFERENCES column_set (column_set_id),
    section_query VARCHAR(4000) NOT NULL,
    PRIMARY KEY (view_code, position)
);

-- A cell links to record view link_view, opened with the row's link_key value (a camelCase column key).
ALTER TABLE column_set_column ADD COLUMN link_view VARCHAR(40) REFERENCES record_view (code);
ALTER TABLE column_set_column ADD COLUMN link_key VARCHAR(60);

-- The same for widget builder tables; link_key is a column name of the source.
ALTER TABLE widget_source_field ADD COLUMN link_view VARCHAR(40) REFERENCES record_view (code);
ALTER TABLE widget_source_field ADD COLUMN link_key VARCHAR(60);

-- Holdings carry the ids of their portfolio, account and customer, so they can link to them.
CREATE OR REPLACE VIEW v_holding_row AS
SELECT h.holding_id,
       COALESCE(p.name, h.portfolio_id) AS portfolio,
       COALESCE(c.name, '')             AS customer,
       COALESCE(i.ticker, '')           AS ticker,
       COALESCE(i.name, '')             AS instrument,
       COALESCE(i.asset_class, '')      AS asset_class,
       h.quantity,
       h.market_value,
       h.unrealized_pnl,
       h.portfolio_id,
       p.account_id,
       a.customer_id
FROM holding h
LEFT JOIN portfolio p ON p.portfolio_id = h.portfolio_id
LEFT JOIN account a ON a.account_id = p.account_id
LEFT JOIN customer c ON c.customer_id = a.customer_id
LEFT JOIN instrument i ON i.instrument_id = h.instrument_id;

--rollback ALTER TABLE widget_source_field DROP COLUMN link_key;
--rollback ALTER TABLE widget_source_field DROP COLUMN link_view;
--rollback ALTER TABLE column_set_column DROP COLUMN link_key;
--rollback ALTER TABLE column_set_column DROP COLUMN link_view;
--rollback DROP TABLE record_view_section;
--rollback DROP TABLE record_view;
