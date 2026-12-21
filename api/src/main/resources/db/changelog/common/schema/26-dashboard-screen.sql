--liquibase formatted sql

--changeset omega-insights:table-dashboard-screen
--preconditions onFail:MARK_RAN
--precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE UPPER(TABLE_NAME) = 'APP_DASHBOARD_SCREEN'
--comment: A user's screens: named dashboards, each with its own widgets and layout, shown as tabs in position order. The page keeps names unique per user (ignoring case).
CREATE TABLE app_dashboard_screen (
    id       BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id  NVARCHAR(40) NOT NULL REFERENCES app_user (id),
    name     NVARCHAR(40) NOT NULL,
    position INT         NOT NULL
);

CREATE INDEX ix_dashboard_screen_user ON app_dashboard_screen (user_id);

--rollback DROP TABLE app_dashboard_screen;

--changeset omega-insights:dashboard-widget-screen
--comment: Each dashboard widget sits on one screen. Here, not in 24-app-user.sql, because dashboard_screen is created after dashboard_widget. A user whose dashboard was built gets one screen, "My dashboard", holding the widgets they had.
ALTER TABLE app_dashboard_widget ADD screen_id BIGINT REFERENCES app_dashboard_screen (id);

INSERT INTO app_dashboard_screen (user_id, name, position)
SELECT id, 'My dashboard', 0 FROM app_user
WHERE dashboard_initialized = 1 OR id IN (SELECT user_id FROM app_dashboard_widget);

UPDATE app_dashboard_widget SET screen_id = (SELECT s.id FROM app_dashboard_screen s WHERE s.user_id = app_dashboard_widget.user_id);

UPDATE app_user SET dashboard_initialized = 1 WHERE id IN (SELECT user_id FROM app_dashboard_screen);

ALTER TABLE app_dashboard_widget ALTER COLUMN screen_id BIGINT NOT NULL;

CREATE INDEX ix_dashboard_widget_screen ON app_dashboard_widget (screen_id);

--rollback DROP INDEX ix_dashboard_widget_screen ON app_dashboard_widget;
--rollback ALTER TABLE app_dashboard_widget DROP COLUMN screen_id;
--rollback DELETE FROM app_dashboard_screen;
