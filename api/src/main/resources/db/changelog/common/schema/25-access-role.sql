--liquibase formatted sql

--changeset omega-insights:table-access-role
--comment: What a user may do. manage_widgets: switch widgets on and off, make them in the widget builder and change them in the widget editor (only where omega.widgets.admin-enabled is on, so never in prod).
CREATE TABLE app_access_role (
    code           NVARCHAR(20)  NOT NULL PRIMARY KEY,
    label          NVARCHAR(60)  NOT NULL,
    manage_widgets BIT      NOT NULL,
    sort_order     INT          NOT NULL
);

--rollback DROP TABLE app_access_role;
