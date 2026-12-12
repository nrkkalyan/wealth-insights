# Omega Insights

Per-user, widget-based dashboard over five investment tables: Customer, Account, Portfolio, Holdings, Instrument.

A Maven multi-module build. The root `pom.xml` is the parent of both modules and builds `web` first, then `api`.

| Module | What | Stack |
|---|---|---|
| [`web/`](web) | Dashboard UI. Maven builds it with npm and packages `dist/` as a jar of static files | React 19, TypeScript, Vite, Mantine, React Query, Recharts |
| [`api/`](api) | REST API: runs the widget queries stored in the database, per-user dashboards. Depends on `web`, so its jar serves the UI too | Spring Boot 4.2, Java 25, JPA, Liquibase, H2 |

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

- `-DskipTests` skips the tests; `-Dweb.skip=true` skips the npm build (the UI is then left out).
- The database is created in `./data` relative to where you run `java -jar`.
- Stop `npm run dev` before packaging on Windows, since it can lock files in `web/node_modules`.

## API

| Method | Endpoint | Returns |
|---|---|---|
| GET | `/api/settings` | Public application settings (app name, locale, currency, ...) |
| GET | `/api/widgets` | Catalog of enabled widgets (id, title, description, entity, visual, visualLabel, size, enabled); `?all=true` adds disabled ones (widget admin only) |
| PUT | `/api/widgets/{id}/enabled` | Switch a widget on or off: `{"enabled": false}` (widget admin only, otherwise 403) |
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
| GET | `/api/users` | Demo users |
| GET | `/api/users/{id}/dashboard` | The user's widgets and grid layout (built from the role template the first time) |
| PUT | `/api/users/{id}/dashboard` | Save widgets and layout |
| DELETE | `/api/users/{id}/dashboard` | Reset to the role template; returns the new dashboard |

## Database

Everything the page shows comes from the database: the schema and all seed data are Liquibase changesets in
[`api/src/main/resources/db/changelog`](api/src/main/resources/db/changelog), listed in `db.changelog-master.yaml`.

| Folder | Contents |
|---|---|
| `schema/` | Tables and views, one file per area (reference, investment, views, settings, widgets, users) |
| `data/` | Seed data, one formatted-SQL file per data set: `segment.sql`, `customer.sql`, `holding.sql`, `widget.sql`, `app-user.sql`, ... |

- **Widgets are rows in `widget`.** Each holds its catalog text, size, visual, value format, and the SQL behind it:
  `data_query` (what it draws) and `detail_query` (the records behind it, which may use `:category`).
  Table columns are in `column_set_column`, KPI colours in `widget_status_band`, catalog groups in `widget_entity`
  and visual names in `widget_visual`. The Java code only runs these queries; to add or change a widget, add a
  changeset with an `INSERT` or `UPDATE`.
- **Switching widgets on and off.** `widget.enabled` decides whether a widget is live. A disabled widget is hidden
  from the catalog and from every dashboard (its place on a dashboard is kept and comes back when it is re-enabled),
  and its data endpoints answer 404. Where `omega.widgets.admin-enabled=true` (the default, for dev and test) the
  "Add widget" panel shows an On/Off switch on every widget. The `prod` profile
  (`--spring.profiles.active=prod`, see `application-prod.properties`) turns that off, and the H2 console with it;
  there a widget is released with a changeset, e.g. `UPDATE widget SET enabled = TRUE WHERE widget_id = '...';`.
  A new widget can be added with `enabled = FALSE`, tested in a test environment by switching it on there, then
  released to prod with that changeset.
- **Custom widgets (widget builder).** Where widget admin is on, the header has a *Widget builder* button. It opens
  a page where you pick the records (a source), how to show them (number, bars, donut, trend, table), what to
  calculate (count, sum, average, ...), a grouping or date, and an optional filter, with a live preview. The server
  writes the SQL itself, only from names in `widget_source`, `widget_source_field` and `widget_aggregate`; a filter
  value must be an existing value of its column, so nothing typed on the page becomes SQL. Custom widgets are rows
  of `widget` plus `widget_builder_spec` in that environment's database. To take one to prod, use *Liquibase
  changeset* on the builder page: save the text as a new changeset file; the widget arrives switched off.
  To offer more data in the builder, add rows to `widget_source` / `widget_source_field` in a new changeset.
- **Editing widgets (widget editor).** Where widget admin is on, *Edit widget* in a widget's ⋯ menu, or the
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
- **Customer, account and instrument views.** Customer names, account ids and instruments in any table (widgets, details, maximized
  views, builder tables) are links that open that customer or account in full, on top of what you were looking at;
  links inside lead on, and Back returns. What a view shows is in `record_view` (the header query and its fields)
  and `record_view_section` (each section's query, visual and columns; queries take the record's id as `:id`).
  Which cells link is set per column by `column_set_column.link_view` / `link_key` (and `widget_source_field` for
  the builder).
  In tables whose rows are customers, accounts or instruments, a click anywhere on a row opens that record (other
  links in the row, such as an account's customer, still work): set per table by `column_set.row_link_view` /
  `row_link_key` (and `widget_source` for the builder).
- **Settings** are in `app_setting` (app name, locale, reporting currency, concentration limit).
- **Changing seed data:** Liquibase runs each changeset once, so do not edit an applied file; add a new changeset
  (a new file included in the master changelog). Or, on a dev machine, edit the file and delete the database.

The database is an H2 file in `data/` under the folder the API runs from (`api/data/` with `spring-boot:run`).
Delete that folder to rebuild it from the changelog and reset every dashboard.
The H2 console is at http://localhost:8080/h2-console (JDBC URL `jdbc:h2:file:./data/omega-insights`, user `sa`).

## Tests

```bash
./mvnw test                     # API integration tests (no npm build)
cd web && npm run build         # type check + production build
```
