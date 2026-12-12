--liquibase formatted sql

--changeset omega-insights:table-app-setting
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'APP_SETTING'
--comment: Application settings; the public ones are served to the web page by GET /api/settings
CREATE TABLE app_setting (
    setting_key   VARCHAR(100) NOT NULL PRIMARY KEY,
    setting_value VARCHAR(500) NOT NULL,
    public_value  BOOLEAN      NOT NULL,
    description   VARCHAR(300)
);

--rollback DROP TABLE app_setting;
