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
- SQL is also stored as data (`ui_widget.data_query`, `ui_record_view_section`, `ui_widget_source.view_name`, ...).
  When you rename a table or column, search the changesets for it too, not only the Java code.
  `StoredSqlTests` and `OmegaInsightsApiApplicationTests` run every stored query and name the one that broke.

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
