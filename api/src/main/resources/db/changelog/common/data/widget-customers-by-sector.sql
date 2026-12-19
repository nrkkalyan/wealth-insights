--liquibase formatted sql

--changeset omega-insights:data-widget-customers-by-sector logicalFilePath:db/changelog/data/widget-customers-by-sector.sql
--comment: Customers by sector: how many customers hold each instrument sector; a click on a bar lists those customers with their exposure to it.
INSERT INTO ui_column_set (column_set_id, description, row_link_view, row_link_key) VALUES
    ('customer-sector', 'Customers by sector records', 'customer', 'customerId');

INSERT INTO ui_column_set_column (column_set_id, position, column_key, header, value_format, link_view, link_key) VALUES
    ('customer-sector', 1, 'customerId', 'Customer ID',       NULL,       NULL,       NULL),
    ('customer-sector', 2, 'customer',   'Customer',          NULL,       'customer', 'customerId'),
    ('customer-sector', 3, 'segment',    'Segment',           NULL,       NULL,       NULL),
    ('customer-sector', 4, 'sector',     'Sector',            NULL,       NULL,       NULL),
    ('customer-sector', 5, 'holdings',   'Holdings',          'number',   NULL,       NULL),
    ('customer-sector', 6, 'exposure',   'Exposure',          'currency', NULL,       NULL),
    ('customer-sector', 7, 'share',      'Share of holdings', 'percent',  NULL,       NULL);

INSERT INTO ui_widget (widget_id, entity_code, sort_order, title, description, visual, value_format,
                    default_w, default_h, min_w, min_h, data_query, table_column_set,
                    detail_title, detail_column_set, detail_query) VALUES
('customers-by-sector', 'Customer', 35, 'Customers by sector',
 'How many customers hold each instrument sector. Click a bar to see those customers and their exposure to it.',
 'hbar', 'number', 6, 8, 4, 6,
 $$SELECT sector, COUNT(*) AS customers
   FROM oi_v_customer_sector_row
   GROUP BY sector ORDER BY customers DESC, sector$$, NULL,
 'Customers by sector', 'customer-sector',
 $$SELECT * FROM oi_v_customer_sector_row
   WHERE CAST(:category AS VARCHAR(100)) IS NULL OR sector = :category
   ORDER BY sector, exposure DESC, customer_id$$);

--rollback DELETE FROM app_dashboard_widget WHERE widget_id = 'customers-by-sector';
--rollback DELETE FROM ui_widget WHERE widget_id = 'customers-by-sector';
--rollback DELETE FROM ui_column_set_column WHERE column_set_id = 'customer-sector';
--rollback DELETE FROM ui_column_set WHERE column_set_id = 'customer-sector';
