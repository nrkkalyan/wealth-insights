# Omega Insights

Per-user, widget-based dashboard over five investment tables: Customer, Account, Portfolio, Holdings, Instrument.

Rules for changing the code, for people and AI coding assistants alike, are in [AGENTS.md](AGENTS.md).

A Maven multi-module build. The root `pom.xml` is the parent of both modules and builds `web` first, then `api`.

| Module | What | Stack |
|---|---|---|
| [`web/`](web) | Dashboard UI. Maven builds it with npm and packages `dist/` as a jar of static files | React 19, TypeScript, Vite, Mantine, React Query, Recharts |
| [`api/`](api) | REST API: runs the widget queries stored in the database, per-user dashboards. Depends on `web`, so its jar serves the UI too | Spring Boot 4.2, Java 25, JPA, Liquibase, H2 |

## Quick start (Windows)

```bat
run.bat          :: build the UI and the API, start on http://localhost:8080 and open the browser
run.bat start    :: start the last build without building again
run.bat dev      :: hot reload: API and UI dev server in two new windows (UI on http://localhost:5173)
run.bat mssql         :: any of them with Spring profiles after it (see Profiles), e.g. run.bat start mssql
run.bat fresh         :: any of them with "fresh": drop the local H2 database and build it again, e.g. run.bat start fresh
run.bat help          :: the options and the profiles there are
```

`set PORT=9090` first to use another port, and `set NO_BROWSER=1` to not open the browser. The build skips the
tests. From PowerShell, type `.\run.bat`.

## Develop (hot reload)

Needs a JDK 25+ and Node 20+. Maven comes with the wrapper (`mvnw`, Windows: `mvnw.cmd`) in the root.

```bash
# 1. API on http://localhost:8080 (Liquibase creates and seeds the database on first start). From the root:
./mvnw -pl api -am compile spring-boot:run

# 2. UI on http://localhost:5173, proxies /api to the API
cd web
npm install
npm run dev
```

## Build and run as one application

From the root, `package` builds `web` (with its own Node, downloaded into `web/target/`), then `api`,
whose jar includes the web jar. One process serves the UI and the API on port 8080. Only a JDK is needed.

```bash
./mvnw clean package            # Windows: mvnw.cmd clean package
java -jar api/target/omega-insights-api-0.0.1-SNAPSHOT.jar
# open http://localhost:8080
```

- `-DskipTests` skips the tests (API and UI unit tests); `-Dweb.skip=true` skips the npm build and its tests (the UI
  is then left out). `-Pe2e` also runs the end-to-end tests against the jar (see Tests).
- The database is created in `./data` relative to where you run `java -jar` (the `local` profile; see Profiles).
- Stop `npm run dev` before packaging on Windows, since it can lock files in `web/node_modules`.
- **Company mirrors:** npm packages come from the `registry` in `web/.npmrc`. That is the one place to change it,
  and it works for plain npm and for the Maven build. `package-lock.json` needs no change. The build downloads Node
  itself from `node.download.root` in the root `pom.xml`; set it in the pom, or pass `-Dnode.download.root=<url>`.

## Profiles

The settings are in `api/src/main/resources`: `application.yml` holds what every profile shares, and each profile
adds its own `application-<profile>.yml`. There are two, one per database, and every environment uses one of them:

| Profile | Database | Demo data | Widget admin (builder, editor, On/Off) |
|---|---|---|---|
| `local` (the default: no profile given) | H2 file in `./data`, H2 console at `/h2-console` | yes (Liquibase context `mock`) | on |
| `mssql` (your machine, dev, test, prod, ...) | SQL Server: `OMEGA_DB_URL` | no; `SPRING_LIQUIBASE_CONTEXTS=common,mock` adds it | off; `OMEGA_WIDGETS_ADMIN_ENABLED=true` turns it on |
| `ninaa` (added to either, e.g. `mssql,ninaa`) | that profile's | that profile's | that profile's |

- Choose one with `--spring.profiles.active=mssql`, `SPRING_PROFILES_ACTIVE=mssql`, or after `run.bat`
  (`run.bat mssql`, `run.bat start mssql`, `run.bat dev mssql`). Without one, `run.bat`, `mvnw spring-boot:run`
  and a plain `java -jar` run `local`.
- `mssql` reads everything that differs between environments from environment variables, so no host or password is
  in the code: `OMEGA_DB_URL` (e.g. `jdbc:sqlserver://dbhost:1433;databaseName=omega_insights;encrypt=true`),
  `OMEGA_DB_USERNAME`, `OMEGA_DB_PASSWORD`, `OMEGA_QUERY_DB_USERNAME`, `OMEGA_QUERY_DB_PASSWORD` (without them the
  application does not start), and optionally `OMEGA_WIDGETS_ADMIN_ENABLED` and `SPRING_LIQUIBASE_CONTEXTS`. The
  comment at the top of `application-mssql.yml` has the SQL that creates the database and both logins. A new
  environment needs no new profile, only its variables; add a profile only for settings variables cannot carry.
- On your own SQL Server (`localhost:1433`), set the variables once, for example (then open a new terminal):
  ```bat
  setx OMEGA_DB_URL "jdbc:sqlserver://localhost:1433;databaseName=omega_insights;encrypt=true;trustServerCertificate=true"
  setx OMEGA_DB_USERNAME omegauser
  setx OMEGA_DB_PASSWORD <password>
  setx OMEGA_QUERY_DB_USERNAME omegareader
  setx OMEGA_QUERY_DB_PASSWORD <password>
  setx OMEGA_WIDGETS_ADMIN_ENABLED true
  setx SPRING_LIQUIBASE_CONTEXTS common,mock
  ```
  and run `run.bat mssql`. Without the demo data (`common` only) there are no users: add one to `app_user` to sign in.
- **Stored SQL runs read-only.** Widget, detail and record view queries are SQL stored in the database, which admins
  can edit, so they run through `StoredQueries` as a second login with read rights only (`OMEGA_QUERY_DB_USERNAME`,
  `OMEGA_QUERY_DB_PASSWORD`; on SQL Server a user with `db_datareader` only), and always in a transaction that is
  rolled back. A statement such as `SELECT ... DELETE FROM oi_customer` saved in a widget is then refused by the
  database. `mssql` does not start without that login (`omega.queries.read-only-login-required`);
  `local` runs stored SQL as its own login, rolled back. Create the login once per database:
  ```sql
  CREATE LOGIN omegareader WITH PASSWORD = '<password>', DEFAULT_DATABASE = omega_insights;
  USE omega_insights;
  CREATE USER omegareader FOR LOGIN omegareader;
  ALTER ROLE db_datareader ADD MEMBER omegareader;
  ```
- **Sign-in.** Without `ninaa`, users sign in on the login page with a user id (`omega.auth.mode: login`). With
  `ninaa` (`application-ninaa.yml`, `omega.auth.mode: token`) the single sign-on in front of the application puts a
  signed JWT on every request, in `Authorization: Bearer ...` or the `JWT` or `OmegaToken` header, and there is no
  login page:
  - the token's signature and expiry are checked with the key from `OMEGA_JWT_JWKS_URI`, `OMEGA_JWT_PUBLIC_KEY`
    (PEM text or file) or `OMEGA_JWT_SECRET` (exactly one; the application does not start otherwise), and its issuer
    and audience with `OMEGA_JWT_ISSUER` / `OMEGA_JWT_AUDIENCE` when set;
  - `Iv-User` is the user id; a user is added to `app_user` on their first visit;
  - `Iv-Groups` gives the access role, read again on every request: `omega_insights_admin` makes an admin,
    `omega_insights_user` a business user, neither: 403, no access;
  - no valid token: 401, and the page says to reload (through the sign-on). Sign out goes to `OMEGA_LOGOUT_URL`, or
    is not offered without it.
  `ninaa` holds only these settings, so run it with a profile that has the database: `run.bat mssql ninaa`,
  `--spring.profiles.active=mssql,ninaa`. The code is in `api/.../access` (`TokenSignIn`, `AuthProperties`); everything
  else asks `CurrentUser` who is calling, whichever way they signed in.
- **Access checks.** `AuthFilter` sees every request before the rest of the application, and is closed by default:
  only the page itself (GET of anything outside `/api` and `/actuator`), `/api/settings`, `/api/session`,
  `/actuator/health` and the local `/h2-console` are open; everything else needs a signed-in user (401, or 403 for a
  token that gives no access). Requests that manage widgets (builder, editor, On/Off, the chat's suggestions and
  vocabulary) also need an admin where widget admin is on (403); their controllers check that again.
- `mssql` runs Liquibase with the context `common`, so the common changesets run and the demo data (context `mock`)
  does not, unless `SPRING_LIQUIBASE_CONTEXTS` adds it. Never add it on a shared server.
- **One SQL for both databases.** The changesets, the SQL stored in the database (widget and record view queries) and
  the SQL in the Java code are written so SQL Server runs them, and H2 runs in its MSSQLServer mode
  (`MODE=MSSQLServer;DATABASE_TO_UPPER=FALSE;CASE_INSENSITIVE_IDENTIFIERS=TRUE` in every H2 URL) so it runs the same
  SQL. Where the two need different words, a Liquibase property in `db.changelog-master.yaml` gives each its own
  (views start with `${create_or_replace_view}`). [AGENTS.md](AGENTS.md) lists what to write and what to avoid.
- **Text is Unicode.** Every text column is `NVARCHAR`, and SQL literals with characters beyond ASCII are written
  `N'...'`, so names and labels in any script (UTF-8 data) are kept on SQL Server whatever the database's collation.
- An H2 database made before this (`./data`) cannot be opened in the new mode and its changesets changed: delete
  `./data` (and `api/data`) once; it is rebuilt with the demo data on the next start.
- The tests run with `local`, and `api/src/test/resources/application-local.yml` replaces the main one there: an
  in-memory H2 database with the demo data. The rest of `application.yml` applies to the tests as it does to the app.

## API

| Method | Endpoint | Returns |
|---|---|---|
| GET | `/api/settings` | Public application settings (app name, locale, currency, ...) |
| GET | `/api/widgets` | Catalog of enabled widgets (id, title, description, entity, visual, visualLabel, size, enabled); `?all=true` adds disabled ones (widget admin only) |
| PUT | `/api/widgets/{id}/enabled` | Switch a widget on or off: `{"enabled": false}` (admins only, where widget admin is on; otherwise 403) |
| GET | `/api/widget-entities` | Catalog groups, in display order |
| GET | `/api/widgets/{id}/data` | What the widget draws: `kind` = `kpi`, `category`, `series` or `table` |
| GET | `/api/widgets/{id}/details?category=` | The records behind the widget, optionally narrowed to one category |
| GET | `/api/widget-builder/options` | Widget builder: sources with their fields, aggregates, visuals (widget admin only, as are all builder endpoints) |
| GET | `/api/widget-builder/sources/{source}/values?field=` | The values a filter on that field can take |
| POST | `/api/widget-builder/preview` | What a widget spec would show, and the SQL written for it, without saving |
| GET / POST | `/api/widget-builder/widgets` | List / create custom widgets |
| PUT / DELETE | `/api/widget-builder/widgets/{id}` | Change / delete a custom widget (deleting takes it off every dashboard) |
| GET | `/api/widget-builder/widgets/{id}/changeset` | A Liquibase changeset that adds the widget to another environment, switched off |
| GET | `/api/widget-editor/options` | Widget editor: record types, visuals and record views to pick from (widget admin only, as are all editor endpoints) |
| GET / PUT | `/api/widget-editor/widgets/{id}` | Read / save a built-in widget with its SQL, columns and status bands (saving runs both queries first) |
| POST | `/api/widget-editor/preview` | What a widget would show with the changes: both queries run read-only, at most 200 rows |
| GET | `/api/widget-editor/widgets/{id}/changeset` | A Liquibase changeset that makes the widget the same in another environment |
| GET | `/api/records/{view}/{id}` | One record in full: `customer` (profile, accounts, allocation, portfolios, top holdings), `account` (profile, portfolios, allocation, holdings) or `instrument` (profile, positions, exposure by customer segment) |
| GET | `/api/session` | Who is signed in (name, role, access role, `canManageWidgets`); 401 when nobody is |
| POST | `/api/chat` | Chat assistant: `{"message": "AUM by segment"}` returns `reply`, `answeredBy` (`assistant` or `matcher`) and, when the question matched, a `result` to show on the dashboard (any signed-in user) |
| GET | `/api/chat/suggestions` | The questions the assistant suggests, in order (any signed-in user) |
| PUT | `/api/chat/suggestions` | Replace them: `{"questions": ["AUM by segment", ...]}`, at most 20, each up to 200 characters, none twice (admins only, where widget admin is on; otherwise 403) |
| GET | `/api/chat/vocabulary` | Every builder source and field with its other words (`synonyms`) for the assistant (any signed-in user) |
| PUT | `/api/chat/vocabulary` | Set the words of the sources and fields listed: `{"sources": [{"code": "customers", "synonyms": ["client"], "fields": [{"name": "segment", "synonyms": ["tier"]}]}]}`; up to 15 per item, each up to 40 characters, no commas, none twice; those not listed keep theirs (admins only, where widget admin is on) |
| POST | `/api/session` | Sign in: `{"userId": "u-alex"}`; 401 for an unknown user id |
| DELETE | `/api/session` | Sign out |
| GET | `/api/users/{id}/screens` | The signed-in user's screens `[{"id", "name"}]` in tab order; the first time, one screen ("My dashboard") with the role template's widgets; 403 for anyone else's |
| POST | `/api/users/{id}/screens` | Add an empty screen: `{"name": "Accounts"}` (blank: "Screen n"); 201 with the screen. At most 20 screens |
| PUT | `/api/users/{id}/screens` | Put the screens in this order: `{"screenIds": [3, 1, 2]}`, each screen once |
| PUT | `/api/users/{id}/screens/{screenId}` | Rename: `{"name": "..."}`, 1 to 40 characters, not the name of another of the user's screens (ignoring case) |
| DELETE | `/api/users/{id}/screens/{screenId}` | Delete a screen and its widgets (400 for the last one); returns the screens left |
| GET | `/api/users/{id}/screens/{screenId}/dashboard` | The screen's widgets and grid layout; 404 for a screen that is not the user's |
| PUT | `/api/users/{id}/screens/{screenId}/dashboard` | Save the screen's widgets and layout |
| DELETE | `/api/users/{id}/screens/{screenId}/dashboard` | Reset the screen to the role template; returns the new dashboard |
| GET / PUT / DELETE | `/api/users/{id}/dashboard` | The same for the user's first screen (from before there were screens) |

Every API call needs a signed-in user (otherwise 401), except signing in and `GET /api/settings`.

## Chat assistant

The dashboard has an assistant on the left (hide it with ×, bring it back with *Assistant* in the header). When a
question matches the data, the answer is shown on the dashboard above the widgets:

- If it reads like an existing widget ("customers by segment", "total AUM"), that widget is shown, with *Pin to this
  screen*.
- Otherwise a result is built for it with the widget builder: a source, a count/total/average/smallest/largest, a
  measure, a grouping ("by risk profile"), months ("per month", "trend"), a filter (a value such as "HNW" or
  "Pension") and a visual (a number, bars, a donut for a breakdown, a trend line or a "top 5" table). Admins can
  *Save as widget*.
- If it matches nothing, the assistant says so, naming the sources it knows (`ui_widget_source`) and the first
  suggested questions.

**Suggested questions.** The questions offered as buttons (at the start and under each answer) are stored in the
`ui_chat_suggestion` table, seeded by `common/data/chat-suggestion.sql`. Admins change them with the pencil in the
assistant's header (*Suggested questions*): add, edit, reorder and remove, then *Save*.

**Vocabulary.** Besides the labels of the builder's sources and fields, the assistant knows other words for them:
"client" for customers, "security" or "stock" for instruments, "rm" or "advisor" for relationship manager, "mv" for
market value, and so on. They are in the `synonyms` columns of `ui_widget_source` and `ui_widget_source_field`
(comma-separated; seeded by `common/data/widget-builder.sql`), are sent to your AI endpoint with the sources and
fields, and admins edit them with the pencil (*Vocabulary*). A field or source added to the builder is understood
by its label at once; add its other words there. As with widgets, that needs widget admin to be on
(`omega.widgets.admin-enabled`), so in prod they are changed with a Liquibase changeset instead.

**Who understands the question.** The built-in matcher (`chat/ChatMatcher.java`) needs nothing external. To use your
own AI instead, set `omega.chat.assistant.url` (and optionally `omega.chat.assistant.api-key`, sent as
`Authorization: Bearer <key>`, best set through the `OMEGA_CHAT_ASSISTANT_API_KEY` environment variable; and
`omega.chat.assistant.timeout`, default 20s). Each question is then POSTed there first as JSON:

```json
{ "question": "...", "instructions": "...",
  "widgets":   [{ "id": "total-aum", "title": "Total AUM", "description": "...", "entity": "Portfolio", "visual": "kpi" }],
  "sources":   [{ "code": "customers", "label": "Customers",
                  "fields": [{ "name": "segment", "label": "Segment", "role": "dimension", "values": ["HNW", "Retail"] }] }],
  "aggregates": [{ "code": "count", "label": "Number of records", "needsField": false, "additive": true }],
  "visuals":   ["kpi", "bar", "hbar", "donut", "line", "table"] }
```

It answers with any of these fields (unknown ones are ignored):

```json
{ "reply": "text for the chat", "widgetId": "an existing widget id", "title": "a title for a built result",
  "spec": { "source": "customers", "visual": "bar", "aggregate": "avg", "measureField": "aum",
            "groupField": "risk_profile", "filterField": "segment", "filterValue": "HNW" } }
```

`spec` is the widget builder's `WidgetSpec`. The builder checks it and writes the SQL, so the AI never sends SQL. If
the endpoint fails, times out, or sends a widget or spec that doesn't check out, the built-in matcher answers
instead. A reply with only `reply` is shown as text, without a result. The request carries the values of dimension
fields (segments, countries, relationship managers, ...), up to 50 per field. It carries no records and no user
details. If your AI speaks another format, put a small adapter in front of it.

## Database

Everything the page shows comes from the database: the schema and all seed data are Liquibase changesets in
[`api/src/main/resources/db/changelog`](api/src/main/resources/db/changelog), listed in `db.changelog-master.yaml`.

| Folder | Contents | Runs in |
|---|---|---|
| `common/schema/` | One file per table, numbered in creation order (`10-customer.sql`, `13-holding.sql`, ...): the table with its indexes, child tables and views. The views that total up holdings over several tables (`oi_v_customer_row`, `oi_v_account_row`, `oi_v_portfolio_row`, `oi_v_instrument_row`, `oi_v_customer_sector_row`, `oi_v_concentrated_portfolio`) are in `16-investment-views.sql`, after the tables they read | every environment |
| `common/data/` | What production needs: reference data (`segment.sql`, `risk-profile.sql`, ...), settings, the widget catalog, builder options, record views, access roles | every environment |
| `mock/` | Demo data only (inserts, no tables), each file named `*-mock-data.sql`: instruments, customers, accounts, portfolios, holdings, monthly AUM, the demo users and their default widgets | only with the `mock` context |

The mock includes in `db.changelog-master.yaml` carry `contextFilter: mock`. The `local` profile
(`application-local.yml`) runs with `spring.liquibase.contexts: mock`; `mssql` runs with `common`, so its databases
get the common changesets and no demo data (their users and data come from elsewhere).

**Every file holds the table or the data as it is now; there are no patch files.** A `CREATE TABLE` has all its
columns, and a data file inserts the final rows. Views are `CREATE OR REPLACE` with `runOnChange`: edit a view in its
file and it is replaced on the next start.
- **Until a shared database has been built from these files**, change a table or its data in its own file, and
  rebuild your local database (`run.bat fresh`, or delete `./data`, for `local`; drop and create `omega_insights` for `mssql`).
- **Once one has**, Liquibase refuses a changed file (it keeps a checksum of every changeset it ran, and stops with
  a validation error): a change then goes in a new changeset at the end of the table's or the data's file, e.g. an
  `ALTER TABLE` or an `UPDATE`.

- **Widgets are rows in `ui_widget`.** Each holds its catalog text, size, visual, value format, and the SQL behind it:
  `data_query` (what it draws) and `detail_query` (the records behind it, which may use `:category`).
  Table columns are in `ui_column_set_column`, KPI colours in `ui_widget_status_band`, catalog groups in `ui_widget_entity`
  and visual names in `ui_widget_visual`. The Java code only runs these queries; to add or change a widget, add a
  changeset with an `INSERT` or `UPDATE`.
- **Users and access roles.** Every user has an access role (`app_user.access_role`, from the `app_access_role` table).
  *Admins* (`manage_widgets = 1`) may switch widgets on and off, build them and edit them; *business users* only
  use their dashboards: they see no builder, no *Edit widget* and no switches, and the API answers 403 if they try.
  Both conditions apply: the user is an admin **and** widget admin is on in the environment, so in prod nobody
  manages widgets from the page. The demo admin is Robin Berg (`u-admin`); the other demo users are business users.
  Give someone admin rights with a changeset: `UPDATE app_user SET access_role = 'admin' WHERE id = '...';`.
- **Signing in.** The page opens on a login page that asks for a user id only (`u-alex`, `u-sam`, `u-jordan` are
  business users, `u-admin` is the admin); single sign-on (SSO) will replace it. Signing in keeps the user in the
  server session (a new session id each time; the cookie is HttpOnly and SameSite=Lax, and lasts 8 hours idle).
  Every API call needs a signed-in user, and a user only opens their own dashboard. *Sign out* is in the user menu;
  when the session ends the page returns to the login page. With no password, anyone who knows a user id can sign
  in as that user: this is a stand-in until SSO, which will only change how the user id gets into the session
  (`SessionController` and `CurrentUser`).
- **Switching widgets on and off.** `ui_widget.enabled` decides whether a widget is live. A disabled widget is hidden
  from the catalog and from every dashboard (its place on a dashboard is kept and comes back when it is re-enabled),
  and its data endpoints answer 404. Where `omega.widgets.admin-enabled` is on (`local`, and `mssql` with
  `OMEGA_WIDGETS_ADMIN_ENABLED=true`, e.g. dev and test) the "Add widget" panel shows admins an On/Off switch on every
  widget. Where it is off (prod) a widget is released with a changeset, e.g. `UPDATE ui_widget SET enabled = 1 WHERE widget_id = '...';`.
  A new widget can be added with `enabled = 0`, tested in a test environment by switching it on there, then
  released to prod with that changeset.
- **Custom widgets (widget builder).** For admins, where widget admin is on, the header has a *Widget builder* button. It opens
  a page where you pick the records (a source), how to show them (number, bars, donut, treemap, trend, table), what to
  calculate (count, sum, average, ...), a grouping or date, and an optional filter, with a live preview. The server
  writes the SQL itself, only from names in `ui_widget_source`, `ui_widget_source_field` and `ui_widget_aggregate`; a filter
  value must be an existing value of its column, so nothing typed on the page becomes SQL. Custom widgets are rows
  of `ui_widget` plus `ui_widget_builder_spec` in that environment's database. To take one to prod, use *Liquibase
  changeset* on the builder page: save the text as a new changeset file; the widget arrives switched off.
  To offer more data in the builder, add rows to `ui_widget_source` / `ui_widget_source_field` in a new changeset.
- **Editing widgets (widget editor).** For admins, where widget admin is on, *Edit widget* in a widget's ⋯ menu, or the
  pencil on its card in *Add widget*, opens it for editing. Custom widgets open in the widget builder. Built-in
  widgets open in the widget editor, where everything about them can change: title, description, catalog group,
  visual, number format, size, the SQL of the widget and of the records behind it, the columns of both tables
  (header, format, links, what a row click opens) and a KPI's status bands. The preview runs the SQL as you type,
  in a read-only transaction that is always rolled back, at most 200 rows and 10 seconds; only a single `SELECT` or
  `WITH` statement is accepted. Saving runs both queries again and checks they fit the visual and the columns, so a
  saved widget always works. Column sets can be shared by several widgets, so changed columns go into a set of the
  widget's own (`widget-<id>-table` / `widget-<id>-detail`). Prod is changed with the *Liquibase changeset* the
  editor exports. The SQL runs with the application's database rights, which is one reason the editor exists only
  where widget admin is on.
- **Screens.** Each user can have several screens: named dashboards shown as tabs above the widgets, each with its
  own widgets and layout (say one with a few KPIs, another with only account widgets). *New screen* adds an empty one
  (*Add widget*, the assistant's *Pin* and the builder's *Add* put widgets on the open screen); double-click a tab, or
  use the *…* menu, to rename it; the menu also moves a screen left or right and deletes it (not the last one).
  *Reset layout* resets the open screen to the role template. Screens are in `app_dashboard_screen`, and each
  `app_dashboard_widget` row has a `screen_id` (`common/schema/26-app-user.sql`).
- **Table columns.** In every table (table widgets, the records behind a chart, record views) drag the right edge
  of a column header to widen or narrow that column; double-click the edge to fit the column to its content, or
  focus it and use the arrow keys (Enter fits). Text that no longer fits ends in "…" and shows whole on hover. The
  record tables have *Reset widths*. Widths last while the page is open (switching screens keeps them), not across a
  reload.
- **Chart types and "Show as".** Every user can show a widget on their own dashboard as another chart type:
  *Show as* in the widget's menu (saved in `app_dashboard_widget.visual`; maximize uses it too). Admins set the default
  for everyone in the widget editor. Only chart types that suit the widget are offered:

  | Data | Chart types | Suits a widget when |
  |---|---|---|
  | one value per category | bar, horizontal bars, lollipop, donut, pie, treemap, waffle, Pareto | donut, pie, treemap, waffle and Pareto show parts of a whole: the values must add up (`ui_widget.additive`; builder widgets: count or sum) and be positive. Donut, pie and waffle take at most 8 categories |
  | values over time | trend line, area, step | always |
  | one number | number, gauge, bullet | gauge and bullet draw a scale from the KPI's status bands: at least two, and values that cannot be negative |
  | rows | table | always (tables have no alternatives) |

  The rules are columns of `ui_widget_visual` (`data_kind`, `part_of_whole`, `max_items`, `needs_status_bands`), and
  which value formats can be parts of a whole is `ui_value_format.part_of_whole` (not signed currency, signed percent or
  percent: those can be negative or are not amounts). They are checked by the server on every save (dashboard, editor, builder); the page also leaves out the ones today's data
  does not fit. A chosen chart type that stops suiting the widget falls back to the widget's own. In the editor,
  *The values add up to a whole* sets `ui_widget.additive` (off for *Customers by sector*: a customer counts in every
  sector they hold).
- **Customers by sector.** Sector belongs to instruments, so a customer is in every sector they hold. The view
  `oi_v_customer_sector_row` has one row per customer and sector held: holdings, exposure (market value) and that
  sector's share of the customer's holdings. The *Customers by sector* widget (Customer group) counts the customers
  holding each sector; a click on a bar lists them, and a click on a row opens the customer.
  Holdings carry their instrument's sector too (`oi_v_holding_row.sector`), so in the widget builder the *Holdings*
  source offers *Sector* to group by, filter on or show as a column.
- **Customer, account and instrument views.** Customer names, account ids and instruments in any table (widgets, details, maximized
  views, builder tables) are links that open that customer or account in full, on top of what you were looking at;
  links inside lead on, and Back returns. What a view shows is in `ui_record_view` (the header query and its fields)
  and `ui_record_view_section` (each section's query, visual and columns; queries take the record's id as `:id`).
  Which cells link is set per column by `ui_column_set_column.link_view` / `link_key` (and `ui_widget_source_field` for
  the builder).
  In tables whose rows are customers, accounts or instruments, a click anywhere on a row opens that record (other
  links in the row, such as an account's customer, still work): set per table by `ui_column_set.row_link_view` /
  `row_link_key` (and `ui_widget_source` for the builder).
- **Settings** are in `app_setting` (app name, locale, reporting currency, concentration limit).
- **Value formats and KPI statuses** are lists in `ui_value_format` (currency, number, percent, ...) and `ui_kpi_status`
  (good, warning, critical), with the names the widget editor shows; widgets, columns, builder fields and status
  bands refer to them. A new code also needs drawing on the page (`lib/format.ts`, the status colours and icons).
  Databases made before these tables existed keep their old check lists of the same codes alongside.
- **Changing seed data:** edit the data's own file and rebuild your database, as long as no shared database has
  been built; after that, add a new changeset at the end of the file (see above).

The database is an H2 file in `data/` under the folder the API runs from (`api/data/` with `spring-boot:run`).
To rebuild it from the changelog and reset every dashboard, start with `run.bat fresh` (or `run.bat start fresh`,
`run.bat dev fresh`; it sets `OMEGA_DB_RECREATE=true`, which drops everything in the H2 database before Liquibase runs),
or delete that folder. `OMEGA_DB_RECREATE` works only on H2: on SQL Server the app refuses to start with it.
The H2 console is at http://localhost:8080/h2-console (JDBC URL `jdbc:h2:file:./data/omega-insights;AUTO_SERVER=TRUE;MODE=MSSQLServer;DATABASE_TO_UPPER=FALSE;CASE_INSENSITIVE_IDENTIFIERS=TRUE`, user `sa`).

## Tests

```bash
./mvnw clean verify             # everything but the end-to-end tests: API tests, UI build, lint (with the id check), UI unit tests (~1 min)
./mvnw clean verify -Pe2e       # the same, then the end-to-end tests against the packaged jar (~1.5 min)
./mvnw test                     # API integration tests only (no npm build)
cd web && npm run build         # type check (app, unit and end-to-end tests) + production build
cd web && npm test              # unit tests (Vitest): formatting, visual rules, builder drafts, dashboard store
cd web && npm run e2e           # end-to-end tests (Playwright) in Chromium against the real app
```

- **API tests** (`api/src/test`) run every widget's SQL (`OmegaInsightsApiApplicationTests`) and every record view
  and widget builder source with each of its fields (`StoredSqlTests`) against the mock data, so a table or column
  renamed in a changeset but not in the SQL stored in the database fails here, naming the view or field.
- **Unit tests** (`web/src/**/*.test.ts`) need no server and run in about a second.
- **End-to-end tests** (`web/e2e/`) start the app themselves on ports of their own, with a fresh in-memory database
  and the mock data, so an app already running on 8080 / 5173 is left alone. `npm run e2e` starts the API from
  source (port 18080) and the Vite dev server (port 5199); `-Pe2e` starts the packaged jar instead (port 18080),
  which tests what is shipped. Set `E2E_API_PORT` / `E2E_WEB_PORT` to use other ports. They sign in as the mock users and cover the dashboard, details, record views,
  the catalog (every widget is drawn once), screens, maximize, "Show as", table sorting, the widget editor, the
  assistant and the widget builder. Every test also fails on
  browser console errors, failed API calls and ids used twice on the page. The first run downloads Chromium
  (`npx playwright install chromium`, which `-Pe2e` does by itself). From npm a run takes 1–2 minutes (the API is
  compiled first); against the jar about 30 seconds. `npm run e2e:ui` runs them in Playwright's UI, and
  `npm run e2e:report` shows the last report, with a trace of each failed test.
- **Database**: all tests run on H2 in its MSSQLServer mode; SQL Server is used only by the running application.
  H2 accepts some SQL that SQL Server refuses (`TRUE`, `||`, a bare `WHERE enabled`), so `SqlServerSqlTests` reads
  all SQL (changesets, the queries stored in them, the SQL in the Java code) and fails on such patterns with file and
  line; the rules are in [AGENTS.md](AGENTS.md). Try a larger SQL change on SQL Server (`mssql`) as well.
- **In the Maven build**: lint (`npm run lint`: oxlint, the container-id check of [AGENTS.md](AGENTS.md) and a check
  that `.github/copilot-instructions.md` is a copy of it) and the unit tests run in every build of `web`, after `npm run build` (so `./mvnw test` alone
  does not run them, as it runs no npm). The end-to-end tests run only with `-Pe2e`, in the `api` module's
  `integration-test` phase, after the jar is packaged.
