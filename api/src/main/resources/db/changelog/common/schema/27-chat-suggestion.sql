--liquibase formatted sql

--changeset omega-insights:table-chat-suggestion
--comment: Questions the chat assistant suggests, in the order shown; admins edit them on the page (where widget admin is on)
CREATE TABLE ui_chat_suggestion (
    id         BIGINT IDENTITY(1,1) PRIMARY KEY,
    question   NVARCHAR(200) NOT NULL,
    sort_order INT          NOT NULL
);

--rollback DROP TABLE ui_chat_suggestion;
