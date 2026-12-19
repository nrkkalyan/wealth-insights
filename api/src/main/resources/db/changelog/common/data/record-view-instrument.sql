--liquibase formatted sql

--changeset omega-insights:data-record-view-instrument logicalFilePath:db/changelog/data/record-view-instrument.sql
--comment: The instrument view, the instrument tables that open it from any row, and holdings cells that link to it
INSERT INTO ui_column_set (column_set_id, description) VALUES
    ('instrument-profile',   'Instrument view: profile'),
    ('instrument-positions', 'Instrument view: positions');

INSERT INTO ui_record_view (code, entity_code, title_column, subtitle_column, header_query, header_column_set) VALUES
    ('instrument', 'Instrument', 'name', 'ticker',
     $$SELECT * FROM oi_v_instrument_row WHERE instrument_id = :id$$, 'instrument-profile');

INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, link_view, link_key) VALUES
    ('instrument-profile',   1, 'assetClass',    'Asset class',    NULL,             NULL,       NULL),
    ('instrument-profile',   2, 'sector',        'Sector',         NULL,             NULL,       NULL),
    ('instrument-profile',   3, 'currency',      'Currency',       NULL,             NULL,       NULL),
    ('instrument-profile',   4, 'price',         'Price',          'number',         NULL,       NULL),
    ('instrument-profile',   5, 'dayChangePct',  'Day change',     'signedPercent',  NULL,       NULL),
    ('instrument-profile',   6, 'holders',       'Positions held', 'number',         NULL,       NULL),
    ('instrument-profile',   7, 'exposure',      'Total exposure', 'currency',       NULL,       NULL),

    ('instrument-positions', 1, 'customer',      'Customer',       NULL,             'customer', 'customerId'),
    ('instrument-positions', 2, 'portfolio',     'Portfolio',      NULL,             NULL,       NULL),
    ('instrument-positions', 3, 'quantity',      'Quantity',       'number',         NULL,       NULL),
    ('instrument-positions', 4, 'marketValue',   'Market value',   'currency',       NULL,       NULL),
    ('instrument-positions', 5, 'unrealizedPnl', 'Unrealized P&L', 'signedCurrency', NULL,       NULL);

INSERT INTO ui_record_view_section (view_code, position, title, visual, value_format, column_set, section_query) VALUES
    ('instrument', 1, 'Positions', 'table', NULL, 'instrument-positions',
     $$SELECT * FROM oi_v_holding_row WHERE instrument_id = :id ORDER BY market_value DESC, holding_id$$),
    ('instrument', 2, 'Exposure by customer segment', 'donut', 'currency', NULL,
     $$SELECT c.segment, SUM(h.market_value) FROM oi_v_holding_row h JOIN oi_customer c ON c.customer_id = h.customer_id
       WHERE h.instrument_id = :id GROUP BY c.segment ORDER BY 2 DESC$$);

-- Instrument tables open the instrument from any row.
UPDATE ui_column_set SET row_link_view = 'instrument', row_link_key = 'instrumentId'
 WHERE column_set_id IN ('instrument', 'top-holdings', 'price-movers');
UPDATE ui_widget_source SET row_link_view = 'instrument', row_link_key = 'instrument_id' WHERE code = 'instruments';

-- In holdings tables the ticker and instrument name open the instrument.
UPDATE ui_column_set_column SET link_view = 'instrument', link_key = 'instrumentId'
 WHERE column_set_id IN ('holding', 'record-holdings') AND column_key IN ('ticker', 'instrument');
UPDATE ui_widget_source_field SET link_view = 'instrument', link_key = 'instrument_id'
 WHERE source_code = 'holdings' AND column_name IN ('ticker', 'instrument');

--rollback UPDATE ui_widget_source_field SET link_view = NULL, link_key = NULL WHERE source_code = 'holdings' AND column_name IN ('ticker', 'instrument');
--rollback UPDATE ui_column_set_column SET link_view = NULL, link_key = NULL WHERE column_set_id IN ('holding', 'record-holdings') AND column_key IN ('ticker', 'instrument');
--rollback UPDATE ui_widget_source SET row_link_view = NULL, row_link_key = NULL WHERE code = 'instruments';
--rollback UPDATE ui_column_set SET row_link_view = NULL, row_link_key = NULL WHERE column_set_id IN ('instrument', 'top-holdings', 'price-movers');
--rollback DELETE FROM ui_record_view_section WHERE view_code = 'instrument';
--rollback DELETE FROM ui_column_set_column WHERE column_set_id IN ('instrument-profile', 'instrument-positions');
--rollback DELETE FROM ui_record_view WHERE code = 'instrument';
--rollback DELETE FROM ui_column_set WHERE column_set_id IN ('instrument-profile', 'instrument-positions');
