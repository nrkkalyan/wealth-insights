// Per-user dashboard state, saved in the browser (localStorage).
// Shape matches what will later be stored by PUT /api/users/{id}/dashboard.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getWidget } from '../widgets/registry';
import { USERS, getUser } from './users';

export interface GridItem {
  i: string; // instance id
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WidgetInstance {
  instanceId: string;
  widgetId: string;
}

export interface UserDashboard {
  widgets: WidgetInstance[];
  layout: GridItem[];
}

const COLS = 12;

/** Places a widget in the first free spot, scanning row by row (left to right, top to bottom). */
function findSpot(layout: GridItem[], w: number, h: number): { x: number; y: number } {
  const occupied = (x: number, y: number) =>
    layout.some((it) => x < it.x + it.w && x + w > it.x && y < it.y + it.h && y + h > it.y);
  for (let y = 0; ; y++) {
    for (let x = 0; x + w <= COLS; x++) {
      if (!occupied(x, y)) return { x, y };
    }
  }
}

const newInstanceId = (widgetId: string) => `${widgetId}--${Math.random().toString(36).slice(2, 8)}`;

function buildDashboard(widgetIds: string[]): UserDashboard {
  const widgets: WidgetInstance[] = [];
  const layout: GridItem[] = [];
  for (const widgetId of widgetIds) {
    const def = getWidget(widgetId);
    if (!def) continue;
    const instanceId = newInstanceId(widgetId);
    widgets.push({ instanceId, widgetId });
    layout.push({ i: instanceId, ...findSpot(layout, def.size.w, def.size.h), w: def.size.w, h: def.size.h });
  }
  return { widgets, layout };
}

interface DashboardState {
  currentUserId: string;
  dashboards: Record<string, UserDashboard>;
  setCurrentUser: (userId: string) => void;
  addWidget: (widgetId: string) => string | undefined;
  removeWidget: (instanceId: string) => void;
  updateLayout: (layout: readonly GridItem[]) => void;
  resetDashboard: () => void;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set, get) => ({
      currentUserId: USERS[0].id,
      dashboards: Object.fromEntries(USERS.map((u) => [u.id, buildDashboard(u.defaultWidgets)])),

      setCurrentUser: (userId) =>
        set((s) => ({
          currentUserId: userId,
          dashboards: s.dashboards[userId]
            ? s.dashboards
            : { ...s.dashboards, [userId]: buildDashboard(getUser(userId).defaultWidgets) },
        })),

      addWidget: (widgetId) => {
        const def = getWidget(widgetId);
        if (!def) return undefined;
        const { currentUserId, dashboards } = get();
        const dash = dashboards[currentUserId] ?? { widgets: [], layout: [] };
        const instanceId = newInstanceId(widgetId);
        const spot = findSpot(dash.layout, def.size.w, def.size.h);
        set({
          dashboards: {
            ...dashboards,
            [currentUserId]: {
              widgets: [...dash.widgets, { instanceId, widgetId }],
              layout: [...dash.layout, { i: instanceId, ...spot, w: def.size.w, h: def.size.h }],
            },
          },
        });
        return instanceId;
      },

      removeWidget: (instanceId) => {
        const { currentUserId, dashboards } = get();
        const dash = dashboards[currentUserId];
        if (!dash) return;
        set({
          dashboards: {
            ...dashboards,
            [currentUserId]: {
              widgets: dash.widgets.filter((w) => w.instanceId !== instanceId),
              layout: dash.layout.filter((l) => l.i !== instanceId),
            },
          },
        });
      },

      updateLayout: (layout) => {
        const { currentUserId, dashboards } = get();
        const dash = dashboards[currentUserId];
        if (!dash) return;
        set({
          dashboards: {
            ...dashboards,
            [currentUserId]: { ...dash, layout: layout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h })) },
          },
        });
      },

      resetDashboard: () => {
        const { currentUserId, dashboards } = get();
        set({ dashboards: { ...dashboards, [currentUserId]: buildDashboard(getUser(currentUserId).defaultWidgets) } });
      },
    }),
    { name: 'omega-insights-dashboards', version: 1 },
  ),
);

export const useCurrentDashboard = () =>
  useDashboardStore((s) => s.dashboards[s.currentUserId] ?? EMPTY);

const EMPTY: UserDashboard = { widgets: [], layout: [] };
