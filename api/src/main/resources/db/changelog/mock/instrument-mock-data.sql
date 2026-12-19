--liquibase formatted sql

--changeset omega-insights:data-instrument logicalFilePath:db/changelog/data/instrument.sql
--comment: Instrument master: securities, funds and cash the portfolios can hold (fictional issuers)
INSERT INTO oi_instrument (instrument_id, ticker, name, asset_class, sector, currency, price, day_change_pct) VALUES
    ('INS-001', 'NWT', 'Northwind Technologies', 'Equity', 'Technology', 'USD', 449.73, -0.72),
    ('INS-002', 'CTS', 'Contoso Systems', 'Equity', 'Technology', 'USD', 344.4, -2.03),
    ('INS-003', 'FBK', 'Fabrikam Semiconductors', 'Equity', 'Technology', 'USD', 426.52, 0.66),
    ('INS-004', 'ADV', 'Adventure Works Health', 'Equity', 'Healthcare', 'USD', 23.89, 3.19),
    ('INS-005', 'LUC', 'Lucerne Pharma', 'Equity', 'Healthcare', 'USD', 423.69, 4.08),
    ('INS-006', 'TLS', 'Tailspin Airlines', 'Equity', 'Industrials', 'EUR', 416.35, 4.39),
    ('INS-007', 'MRG', 'Margie Logistics', 'Equity', 'Industrials', 'USD', 38.72, -0.14),
    ('INS-008', 'WWI', 'Wide World Importers', 'Equity', 'Consumer', 'USD', 394.53, 2.66),
    ('INS-009', 'CFE', 'Coho Foods', 'Equity', 'Consumer', 'USD', 273.07, -2.74),
    ('INS-010', 'FTH', 'Fourth Coffee', 'Equity', 'Consumer', 'SEK', 405.28, 2.57),
    ('INS-011', 'WGB', 'Woodgrove Bancorp', 'Equity', 'Financials', 'USD', 392.76, -3.45),
    ('INS-012', 'PRS', 'Proseware Insurance', 'Equity', 'Financials', 'USD', 320.44, -2.91),
    ('INS-013', 'LTE', 'Litware Energy', 'Equity', 'Energy', 'SEK', 379.64, 3.01),
    ('INS-014', 'BLU', 'Blue Yonder Renewables', 'Equity', 'Energy', 'SEK', 320.37, 3.55),
    ('INS-015', 'TRY', 'Trey Utilities', 'Equity', 'Utilities', 'EUR', 252.14, -0.07),
    ('INS-016', 'ALP', 'Alpine Ski Real Estate', 'Equity', 'Real Estate', 'EUR', 438.58, -1.05),
    ('INS-017', 'UST10', 'US Treasury 10Y', 'Fixed Income', 'Government', 'EUR', 100.18, -0.56),
    ('INS-018', 'BUND5', 'German Bund 5Y', 'Fixed Income', 'Government', 'EUR', 101.79, -0.07),
    ('INS-019', 'SGB7', 'Swedish Govt 7Y', 'Fixed Income', 'Government', 'SEK', 92.03, -0.18),
    ('INS-020', 'WGB28', 'Woodgrove 4.25% 2028', 'Fixed Income', 'Financials', 'USD', 95.74, -0.4),
    ('INS-021', 'NWT31', 'Northwind 3.8% 2031', 'Fixed Income', 'Technology', 'USD', 95.39, 0.2),
    ('INS-022', 'LTE29', 'Litware Green Bond 2029', 'Fixed Income', 'Energy', 'EUR', 97.39, -0.2),
    ('INS-023', 'GLEQ', 'Global Equity Index Fund', 'Fund / ETF', 'Diversified', 'USD', 70.33, 0.27),
    ('INS-024', 'EMEQ', 'Emerging Markets ETF', 'Fund / ETF', 'Diversified', 'USD', 84.49, 0.66),
    ('INS-025', 'ESGW', 'World ESG Leaders ETF', 'Fund / ETF', 'Diversified', 'USD', 137.35, -0.58),
    ('INS-026', 'CORP', 'Corporate Bond Fund', 'Fund / ETF', 'Diversified', 'SEK', 180.09, 0.34),
    ('INS-027', 'TECH', 'Technology Sector ETF', 'Fund / ETF', 'Technology', 'EUR', 83.12, -0.15),
    ('INS-028', 'GOLD', 'Physical Gold ETC', 'Alternatives', 'Commodities', 'EUR', 121.77, -0.34),
    ('INS-029', 'PEQ1', 'Private Equity Fund I', 'Alternatives', 'Private Markets', 'SEK', 88.9, 0.51),
    ('INS-030', 'INFR', 'Infrastructure Fund', 'Alternatives', 'Private Markets', 'SEK', 129.58, -0.18),
    ('INS-031', 'USDMM', 'USD Money Market', 'Cash', 'Cash', 'SEK', 1.0, 0.0);

--rollback DELETE FROM oi_instrument;
