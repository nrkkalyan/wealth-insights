--liquibase formatted sql

--changeset omega-insights:data-app-user-admin logicalFilePath:db/changelog/data/app-user-admin.sql
--comment: A demo admin (fictional), who manages widgets. The other demo users stay business users.
INSERT INTO app_user (id, name, role, initials, dashboard_initialized, access_role) VALUES
    ('u-admin', 'Robin Berg', 'Dashboard Administrator', 'RB', FALSE, 'admin');

INSERT INTO app_user_default_widget (user_id, position, widget_id) VALUES
    ('u-admin', 0, 'customer-count'),
    ('u-admin', 1, 'active-accounts'),
    ('u-admin', 2, 'total-aum'),
    ('u-admin', 3, 'customers-by-segment'),
    ('u-admin', 4, 'aum-trend'),
    ('u-admin', 5, 'top-customers');

--rollback DELETE FROM app_dashboard_widget WHERE user_id = 'u-admin';
--rollback DELETE FROM app_user_default_widget WHERE user_id = 'u-admin';
--rollback DELETE FROM app_user WHERE id = 'u-admin';
