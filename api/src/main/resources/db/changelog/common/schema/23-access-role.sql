--liquibase formatted sql

--changeset omega-insights:table-access-role
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'APP_ACCESS_ROLE'
--comment: What a user may do. manage_widgets: switch widgets on and off, make them in the widget builder and change them in the widget editor (only where omega.widgets.admin-enabled is on, so never in prod).
CREATE TABLE app_access_role (
    code           VARCHAR(20)  NOT NULL PRIMARY KEY,
    label          VARCHAR(60)  NOT NULL,
    manage_widgets BOOLEAN      NOT NULL,
    sort_order     INT          NOT NULL
);

--rollback DROP TABLE app_access_role;
