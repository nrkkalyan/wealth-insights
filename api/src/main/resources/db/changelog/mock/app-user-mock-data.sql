--liquibase formatted sql

--changeset omega-insights:data-app-user logicalFilePath:db/changelog/data/app-user.sql
--comment: Demo users (fictional)
INSERT INTO app_user (id, name, role, initials, dashboard_initialized) VALUES
    ('u-alex',   'Alex Morgan', 'Relationship Manager', 'AM', 0),
    ('u-sam',    'Sam Patel',   'Portfolio Analyst',    'SP', 0),
    ('u-jordan', 'Jordan Lee',  'Head of Wealth',       'JL', 0);

--rollback DELETE FROM app_user;
