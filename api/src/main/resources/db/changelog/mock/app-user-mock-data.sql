--liquibase formatted sql

--changeset omega-insights:data-app-user
--comment: Demo users (fictional): three business users, and an admin who manages widgets
INSERT INTO app_user (id, name, role, initials, dashboard_initialized, access_role) VALUES
    ('u-alex',   'Alex Morgan', 'Relationship Manager',    'AM', 0, 'business'),
    ('u-sam',    'Sam Patel',   'Portfolio Analyst',       'SP', 0, 'business'),
    ('u-jordan', 'Jordan Lee',  'Head of Wealth',          'JL', 0, 'business'),
    ('u-admin',  'Robin Berg',  'Dashboard Administrator', 'RB', 0, 'admin');

--rollback DELETE FROM app_user;
