<!-- A copy of AGENTS.md, made by `cd web && npm run sync-ai-rules`. Edit AGENTS.md, not this file. -->

# Rules for working on Omega Insights

These rules are for everyone who changes this code, and for every AI coding assistant (Claude Code, GitHub Copilot,
Gemini / Antigravity, Cursor, Codex, ...). This file is the one source; the files each tool reads point here or are
copied from here (see the end). The build checks the rules marked **(checked)**, so a change that breaks one fails
`./mvnw verify`, whoever or whatever wrote it.

Read [README.md](README.md) for what the app does, how to run it and how the database is laid out.

## Project at a glance

- `web/`: the UI. React 19, TypeScript, Vite, Mantine 9, TanStack Query, Zustand, Recharts.
- `api/`: the REST API. Spring Boot, Java 25+, JPA, Liquibase, H2. Its jar also serves the UI.
- Widgets, record views, builder options and settings are **rows in the database**, including the SQL behind them.
  The Java code runs that SQL; it does not hold it.

## UI: every container has an id (checked)

- **Every** `<div>`, `<section>`, `<header>`, `<nav>`, `<main>`, `<aside>`, `<form>` and `<table>` you add or change
  gets an `id`, so any part of the page can be named and found in the code. This applies to new components and to
  edits of existing ones.
- So does the outer element of every component that renders a `div`: Mantine `Group`, `Stack`, `Card`, `Box`,
  `Center`, `SimpleGrid`, `Grid`, `Paper`, `Alert`, `Badge`, `ScrollArea`, `Tabs`, `Accordion.Item`, `Modal`,
  `Drawer`, `Menu.Dropdown`, `Menu.Label`, `Menu.Divider`, chips, and our own components whose root is a container.
  - Mantine layout components take `id` directly: `<Group id="orders-filters">`.
  - Mantine **inputs** (`TextInput`, `Select`, `Textarea`, `Switch`, `Checkbox`, ...) put `id` on the `<input>`, so
    their outer `div` needs `attributes={{ root: { id } }}`. In the editor use `{...fieldIds('editor-title')}`
    (`web/src/components/editor/fieldIds.ts`), which sets both.
  - Not covered: a library's own inner parts, tooltips (they exist only while hovered), `Tabs.Panel` and
    `Accordion.Panel` (Mantine names them after the `Tabs` / `Accordion` id; giving them another id breaks the link
    from their tab for screen readers), table rows and cells, and list items.
- **Naming:** `<area>-<section>` in lower-case kebab case, e.g. `app-header`, `catalog-search`,
  `editor-preview-body`. The area is the page, tab or shared component.
- **Unique on the page.** Something rendered more than once (per widget, row, group, ...) puts the varying part in
  its id, slugified if it is text: `widget-${instanceId}-header`, `catalog-card-${widgetId}`. A component that can
  appear twice on one page takes an `id` or `idPrefix` prop (see `WidgetBody`, `DataTable`).
- **How it is checked:** `npm run lint` runs `web/scripts/check-container-ids.mjs` over `web/src`, and the Maven
  build runs `npm run lint`. The end-to-end tests also fail when two elements on a page share an id. To check
  files yourself: `cd web && node scripts/check-container-ids.mjs src` (or give file names).

## UI: other conventions

- Data comes from the API through TanStack Query hooks in `web/src/api/`; dashboard state is in
  `web/src/state/dashboardStore.ts` (Zustand). Do not call `fetch` from components.
- Keep the end-to-end tests able to find things: prefer stable ids and accessible names (`aria-label`, button text)
  over CSS classes when you change markup that a test in `web/e2e/` uses, and update the test with the change.

## Database

- Table names carry a prefix for what they hold:
  - `oi_`: the business data (customers, accounts, portfolios, holdings, instruments, their lookups, and the
    `oi_v_*` views);
  - `ui_`: what the UI is made of (widgets, visuals, column sets, record views, builder sources, chat suggestions,
    value formats, KPI statuses);
  - `app_`: users, access roles, screens and dashboards, settings.
- The schema and all seed data are Liquibase changesets in `api/src/main/resources/db/changelog/`: `common/` runs
  everywhere, `mock/` only with the `mock` context (demo data, inserts only). The README's *Database* section says
  how to add or change a table.
- Settings are `api/src/main/resources/application.yml` plus one `application-<profile>.yml` per database: `local`
  (the default; H2 file database with the demo data) and `mssql` (SQL Server, for every environment), and `ninaa`
  (single sign-on), added to either. What differs between environments comes from environment variables; do not add
  a profile per environment. Never put
  passwords in these files, nor host or user names of a shared server: they come from environment variables
  (`OMEGA_DB_URL`, `OMEGA_DB_USERNAME`, `OMEGA_DB_PASSWORD`, ...; see `application-mssql.yml`). Only `local` has the
  `mock` Liquibase context; on `mssql` a developer adds it with `SPRING_LIQUIBASE_CONTEXTS`, never on a shared server.
  See the README's *Profiles* section.
- Changesets have no patch files: every file holds its table or data as it is now. Until a shared database has been
  built from them, change a table or its data in its own file (not with a new `ALTER` / `UPDATE` file) and rebuild
  the local database; once one has, Liquibase refuses changed files and a change becomes a new changeset at the end
  of that file.
- Who is calling is always `CurrentUser` (`access/`): never read a session attribute or a token header anywhere else.
  It is the login page's session, or with the `ninaa` profile the single sign-on's signed JWT (`TokenSignIn`: user
  from `Iv-User`, access role from `Iv-Groups`). Signing keys come from environment variables, never from a file.
- `AuthFilter` checks every request first and is closed by default: anything but the page (GET outside `/api` and
  `/actuator`) and its short `PUBLIC` list needs a signed-in user. A new endpoint that must be open goes on that list;
  a new admin endpoint goes in `isAdminRequest` and also calls `WidgetAdminAccess.require()` in its controller.
- SQL is also stored as data (`ui_widget.data_query`, `ui_record_view_section`, `ui_widget_source.view_name`, ...).
  When you rename a table or column, search the changesets for it too, not only the Java code.
  `StoredSqlTests` and `OmegaInsightsApiApplicationTests` run every stored query and name the one that broke.

## SQL: it must run on SQL Server and on H2 (checked)

All SQL (changesets, queries stored in the database, SQL in Java, SQL the widget builder writes) is written so SQL
Server runs it; H2 runs it in its MSSQLServer mode. The tests run on H2 only, which accepts some SQL that SQL Server
refuses, so `SqlServerSqlTests` reads all SQL instead (changesets with their rollback lines, the queries stored in
their literals, and the SQL strings in the Java code) and fails on the patterns below, naming file and line. It
cannot see everything (an alias missing on a subquery, for one): try a larger SQL change on SQL Server (the `mssql`
profile) before it goes further. A new pattern to catch goes in its `RULES`.

| Write | Not |
|---|---|
| `NVARCHAR(n)` for text (`NVARCHAR(4000)` at most), also in `CAST(x AS NVARCHAR(n))` | `VARCHAR`, `CHAR`, `CLOB`, `TEXT` |
| `BIT`, with `1` / `0` | `BOOLEAN`, `TRUE` / `FALSE` |
| `WHERE enabled = 1` | `WHERE enabled` (a column alone is no condition on SQL Server) |
| `CASE WHEN x IN (...) THEN 1 ELSE 0 END AS flag` | `x IN (...) AS flag`, `EXISTS (...) AS flag` |
| `SELECT TOP 10 ... ORDER BY ...` | `LIMIT 10`, `FETCH FIRST` |
| `CONCAT(a, ' ', b)` | `a \|\| b`, `a + b` with numbers |
| `CASE WHEN w < 3 THEN 3 ELSE w END` | `GREATEST`, `LEAST` (SQL Server 2022 only) |
| `'...'` strings, quotes doubled (`''HNW''`); `N'...'` for one with characters beyond ASCII (`N'Bergström'`), also inside a stored query | `$$...$$`, `U&'\00f6'` |
| `'2024-01-31'` for a date | `DATE '2024-01-31'`, `CURRENT_DATE` (use `CAST(CURRENT_TIMESTAMP AS DATE)`) |
| `FLOAT`, `BIGINT IDENTITY(1,1)` | `DOUBLE PRECISION`, `GENERATED ... AS IDENTITY`, `CLOB` / `TEXT` |
| `ALTER TABLE t ADD c ...`; `ALTER COLUMN c BIGINT NOT NULL` | `ADD COLUMN`; `ALTER COLUMN c SET NOT NULL` |
| an alias on every subquery in `FROM`: `FROM (SELECT ...) totals` | `FROM (SELECT ...)` |
| `UPDATE t SET c = (SELECT ... WHERE x.id = t.id)` | `UPDATE t a SET ...` (an alias after the table) |
| `${create_or_replace_view} v AS` (a property in `db.changelog-master.yaml`) | `CREATE OR REPLACE VIEW` |
| month names spelled out with `CASE MONTH(d) ...` (see `BuilderService.monthLabel`) | `FORMATDATETIME`, `TO_CHAR`, `FORMAT` |

- Text is Unicode end to end: `NVARCHAR` columns, `N'...'` literals (the `literal()` helpers in `BuilderService` and
  `WidgetEditorService` write them), and the SQL Server driver sends parameters as Unicode. Without the `N`, SQL
  Server turns characters outside the database's code page into `?`. `WidgetEditorTests.keepsTextInEveryScript`
  checks it.
- Every H2 URL carries `MODE=MSSQLServer;DATABASE_TO_UPPER=FALSE;CASE_INSENSITIVE_IDENTIFIERS=TRUE`.
- SQL stored in the database (widget, detail and record view queries, which admins edit) runs only through
  `StoredQueries`: as a read-only login of its own (`omega.queries.username`, required on SQL Server) and in a
  transaction that is always rolled back. Never run such SQL with the application's `JdbcTemplate`.

## Tests: run them before you call a change done

| Command | What it checks | Time |
|---|---|---|
| `./mvnw clean verify` | API tests, the UI build (type check), lint with the id check, UI unit tests | ~1 min |
| `./mvnw clean verify -Pe2e` | the same, then the Playwright end-to-end tests against the packaged jar | ~2 min |
| `cd web && npm run lint` | oxlint and the container-id check | seconds |
| `cd web && npm test` | Vitest unit tests (`web/src/**/*.test.ts`) | ~1 s |
| `cd web && npm run e2e` | end-to-end tests from source (starts its own API and Vite on ports 18080 / 5199) | 1–2 min |

- A new UI feature gets an end-to-end test in `web/e2e/`; logic without a page (formatting, rules, store) gets a
  unit test next to it.
- The end-to-end fixture (`web/e2e/fixtures.ts`) fails a test on browser console errors, failed API calls and ids
  used twice. Do not loosen it to make a test pass: fix the cause. A test that expects an error clears it itself
  (see `screens.spec.ts`).
- Tests share one database and run one at a time; a test that changes a dashboard puts it back.

## Git

- Do not commit `web/node_modules`, `target/`, `data/` (the local H2 database) or test reports.

## Where each tool reads these rules

| Tool | Reads |
|---|---|
| GitHub Copilot (VS Code, coding agent, CLI), Cursor, Codex, Windsurf, Antigravity | `AGENTS.md` (this file) |
| GitHub Copilot in JetBrains / Visual Studio / Xcode | `.github/copilot-instructions.md`: a copy of this file |
| Claude Code | `CLAUDE.md`, which imports this file |
| Gemini CLI | `GEMINI.md`, which imports this file |

Change the rules here. Then copy this file to `.github/copilot-instructions.md`
(`cd web && npm run sync-ai-rules`); `npm run lint` fails while the two differ.
