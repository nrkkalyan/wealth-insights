--liquibase formatted sql

--changeset omega-insights:data-access-role logicalFilePath:db/changelog/data/access-role.sql
--comment: Admins manage widgets; business users use dashboards only
INSERT INTO app_access_role (code, label, manage_widgets, sort_order) VALUES
    ('admin',    'Admin',         1,  10),
    ('business', 'Business user', 0, 20);

--rollback DELETE FROM app_access_role;
