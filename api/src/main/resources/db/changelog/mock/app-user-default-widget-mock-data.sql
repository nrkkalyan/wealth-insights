--liquibase formatted sql

--changeset omega-insights:data-app-user-default-widget
--comment: The widgets each user's dashboard starts with, and returns to on reset
INSERT INTO app_user_default_widget (user_id, position, widget_id) VALUES
    ('u-alex',   0, 'customer-count'),
    ('u-alex',   1, 'active-accounts'),
    ('u-alex',   2, 'total-aum'),
    ('u-alex',   3, 'customers-by-segment'),
    ('u-alex',   4, 'accounts-by-type'),
    ('u-alex',   5, 'aum-by-account-type'),
    ('u-alex',   6, 'top-customers'),
    ('u-alex',   7, 'recent-accounts'),

    ('u-sam',    0, 'total-aum'),
    ('u-sam',    1, 'unrealized-pnl'),
    ('u-sam',    2, 'concentration-risk'),
    ('u-sam',    3, 'asset-allocation'),
    ('u-sam',    4, 'exposure-by-sector'),
    ('u-sam',    5, 'top-holdings'),
    ('u-sam',    6, 'price-movers'),

    ('u-jordan', 0, 'total-aum'),
    ('u-jordan', 1, 'customer-count'),
    ('u-jordan', 2, 'unrealized-pnl'),
    ('u-jordan', 3, 'concentration-risk'),
    ('u-jordan', 4, 'aum-trend'),
    ('u-jordan', 5, 'aum-by-strategy'),

    ('u-admin',  0, 'customer-count'),
    ('u-admin',  1, 'active-accounts'),
    ('u-admin',  2, 'total-aum'),
    ('u-admin',  3, 'customers-by-segment'),
    ('u-admin',  4, 'aum-trend'),
    ('u-admin',  5, 'top-customers');

--rollback DELETE FROM app_user_default_widget;
