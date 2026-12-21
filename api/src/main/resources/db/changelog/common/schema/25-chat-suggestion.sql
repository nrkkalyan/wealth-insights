--liquibase formatted sql

--changeset omega-insights:table-chat-suggestion
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'UI_CHAT_SUGGESTION'
--comment: Questions the chat assistant suggests, in the order shown; admins edit them on the page (where widget admin is on)
CREATE TABLE ui_chat_suggestion (
    id         BIGINT IDENTITY(1,1) PRIMARY KEY,
    question   NVARCHAR(200) NOT NULL,
    sort_order INT          NOT NULL
);

--rollback DROP TABLE ui_chat_suggestion;
