--liquibase formatted sql

--changeset omega-insights:table-app-user
--comment: Dashboard users (access_role: what they may do; business users by default), the widgets each user's dashboard starts with, and each user's screens and saved dashboard widgets. A screen is a named dashboard, shown as a tab in position order (the page keeps names unique per user, ignoring case); each dashboard widget sits on one screen. visual: a user can show a widget as another visual that suits it ("Show as" on the widget card); null shows the widget's own visual.
CREATE TABLE app_user (
    id                    NVARCHAR(40)  NOT NULL PRIMARY KEY,
    name                  NVARCHAR(200) NOT NULL,
    role                  NVARCHAR(100) NOT NULL,
    initials              NVARCHAR(4)   NOT NULL,
    dashboard_initialized BIT      NOT NULL DEFAULT 0,
    access_role           NVARCHAR(20)  DEFAULT 'business' NOT NULL REFERENCES app_access_role (code)
);

CREATE TABLE app_user_default_widget (
    user_id   NVARCHAR(40) NOT NULL REFERENCES app_user (id),
    position  INT         NOT NULL,
    widget_id NVARCHAR(60) NOT NULL REFERENCES ui_widget (widget_id),
    PRIMARY KEY (user_id, position)
);

CREATE TABLE app_dashboard_screen (
    id       BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id  NVARCHAR(40) NOT NULL REFERENCES app_user (id),
    name     NVARCHAR(40) NOT NULL,
    position INT         NOT NULL
);

CREATE INDEX ix_dashboard_screen_user ON app_dashboard_screen (user_id);

CREATE TABLE app_dashboard_widget (
    id          BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id     NVARCHAR(40)  NOT NULL REFERENCES app_user (id),
    instance_id NVARCHAR(100) NOT NULL,
    widget_id   NVARCHAR(60)  NOT NULL REFERENCES ui_widget (widget_id),
    position    INT          NOT NULL,
    x           INT          NOT NULL,
    y           INT          NOT NULL,
    w           INT          NOT NULL,
    h           INT          NOT NULL,
    visual      NVARCHAR(20)  REFERENCES ui_widget_visual (code),
    screen_id   BIGINT       NOT NULL REFERENCES app_dashboard_screen (id),
    UNIQUE (user_id, instance_id)
);

CREATE INDEX ix_dashboard_widget_user ON app_dashboard_widget (user_id);
CREATE INDEX ix_dashboard_widget_screen ON app_dashboard_widget (screen_id);

--rollback DROP TABLE app_dashboard_widget;
--rollback DROP TABLE app_dashboard_screen;
--rollback DROP TABLE app_user_default_widget;
--rollback DROP TABLE app_user;

