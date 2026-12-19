--liquibase formatted sql

--changeset omega-insights:data-value-format-part-of-whole
--comment: Signed values can be negative and percentages are not amounts: neither can be parts of a whole. Was hard-coded in VisualOption.java and visualRules.ts.
UPDATE ui_value_format SET part_of_whole = FALSE WHERE code IN ('signedCurrency', 'signedPercent', 'percent');

--rollback UPDATE ui_value_format SET part_of_whole = TRUE;
