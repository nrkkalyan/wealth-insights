# Omega Insights – dashboard MVP (front end)

Per-user, widget-based dashboard over five investment tables: Customer, Account, Portfolio, Holdings, Instrument.
Data, widget queries and saved dashboards come from the Spring Boot API in [`../api`](../api).

## Run

```bash
# start the API first (see ../README.md), then:
npm install
npm run dev        # http://localhost:5173, proxies /api to http://localhost:8080
npm run build      # type check + production build
```

## What you can do

- Switch between three demo users (top right). Each starts from a role template and keeps their own layout.
- **Add** widgets from the catalog (grouped by table, searchable).
- **Remove**, **move** (drag the title) and **resize** (bottom-right corner) widgets.
- **Maximize** a widget to full screen, with its records underneath.
- **View details**: click a bar, slice or legend row to see the underlying records, filtered to that category.
- **Reset layout** returns the current user to their role default.

Layouts are saved on the server per user (`PUT /api/users/{id}/dashboard`), half a second after each change.
Only the selected user is remembered in `localStorage`.

## Structure

```
src/
  api/           client.ts (fetch wrapper), widgetApi.ts (catalog, data, details), userApi.ts (users, dashboards)
  widgets/       types.ts – shapes returned by the API
  state/         dashboardStore.ts (current user's dashboard, debounced save), uiStore.ts
  components/    grid, widget card, catalog, details panel, maximized view, charts/, DataTable
```
