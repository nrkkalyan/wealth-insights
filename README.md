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
