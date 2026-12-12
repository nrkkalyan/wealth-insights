--liquibase formatted sql

--changeset omega-insights:data-access-role logicalFilePath:db/changelog/data/access-role.sql
--comment: Admins manage widgets; business users use dashboards only
INSERT INTO access_role (code, label, manage_widgets, sort_order) VALUES
    ('admin',    'Admin',         TRUE,  10),
    ('business', 'Business user', FALSE, 20);

--rollback DELETE FROM access_role;
