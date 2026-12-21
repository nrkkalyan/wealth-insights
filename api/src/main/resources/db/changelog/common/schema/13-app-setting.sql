--liquibase formatted sql

--changeset omega-insights:table-app-setting
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'APP_SETTING'
--comment: Application settings; the public ones are served to the web page by GET /api/settings
CREATE TABLE app_setting (
    setting_key   NVARCHAR(100) NOT NULL PRIMARY KEY,
    setting_value NVARCHAR(500) NOT NULL,
    public_value  BIT      NOT NULL,
    description   NVARCHAR(300)
);

--rollback DROP TABLE app_setting;
