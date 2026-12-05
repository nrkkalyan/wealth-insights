# Omega Insights – dashboard MVP (front end)

Per-user, widget-based dashboard over five investment tables: Customer, Account, Portfolio, Holdings, Instrument.
This MVP runs entirely in the browser on generated sample data; the Spring Boot API comes next.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (or pass --port)
npm run build      # type check + production build
```

## What you can do

- Switch between three demo users (top right). Each starts from a role template and keeps their own layout.
- **Add** widgets from the catalog (grouped by table, searchable).
- **Remove**, **move** (drag the title) and **resize** (bottom-right corner) widgets.
- **Maximize** a widget to full screen, with its records underneath.
- **View details**: click a bar, slice or legend row to see the underlying records, filtered to that category.
- **Reset layout** returns the current user to their role default.

Layouts are saved in `localStorage` under `omega-insights-dashboards`.

## Structure

```
src/
  data/          types.ts (5 tables), mockData.ts (seeded sample data)
  widgets/       types.ts (widget contract), registry.ts (widget catalog: data + details queries)
  api/           widgetApi.ts – the only layer to change when the Spring Boot API exists
  state/         users.ts (demo users + templates), dashboardStore.ts (per-user layouts), uiStore.ts
  components/    grid, widget card, catalog, details panel, maximized view, charts/, DataTable
```

## Moving to the backend

`src/api/widgetApi.ts` maps to these endpoints:

| Front end | Spring Boot endpoint |
|---|---|
| `fetchWidgetData(id)` | `GET /api/widgets/{id}/data` |
| `fetchWidgetDetails(id, category)` | `GET /api/widgets/{id}/details?category=` |
| `dashboardStore` persistence | `GET/PUT /api/users/{id}/dashboard` |

The `load`/`details` logic in `widgets/registry.ts` moves to the server as one query per widget.
