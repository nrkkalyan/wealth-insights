--liquibase formatted sql

--changeset omega-insights:data-chat-suggestion
--comment: The chat assistant's first suggested questions; admins change them on the page afterwards
INSERT INTO ui_chat_suggestion (question, sort_order) VALUES
    ('How many HNW customers?',          10),
    ('AUM by segment',                   20),
    ('Top 5 holdings by market value',   30),
    ('Market value breakdown by sector', 40),
    ('Accounts opened per month',        50);

--rollback DELETE FROM ui_chat_suggestion;
