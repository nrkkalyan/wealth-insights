// The current user's screens (named dashboards, shown as tabs) and the widgets on the open one. The server owns
// them (/api/users/{id}/screens...); edits apply here first so dragging stays instant, then are saved after a short
// pause. The user is the signed-in one (GET /api/session); nothing is kept in the browser.
import { create } from 'zustand';
import {
  createScreen as createScreenApi,
  deleteScreen as deleteScreenApi,
  fetchDashboard,
  fetchScreens,
  orderScreens,
  renameScreen as renameScreenApi,
  resetDashboard as resetDashboardApi,
  saveDashboard,
  type Dashboard,
  type GridItem,
  type Screen,
} from '../api/userApi';
import type { Visual, WidgetDefinition } from '../widgets/types';

export type { GridItem, Screen };

const COLS = 12;
const SAVE_DELAY_MS = 500;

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

const sameLayout = (a: readonly GridItem[], b: readonly GridItem[]) =>
  a.length === b.length &&
  a.every((it) => {
    const o = b.find((x) => x.i === it.i);
    return o && o.x === it.x && o.y === it.y && o.w === it.w && o.h === it.h;
  });

// ---------- debounced save ----------
let pending: { userId: string; screenId: number; dashboard: Dashboard } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function flushSave(): Promise<void> {
  clearTimeout(timer);
  if (!pending) return Promise.resolve();
  const { userId, screenId, dashboard } = pending;
  pending = null;
  useDashboardStore.setState({ saving: true });
  return saveDashboard(userId, screenId, dashboard)
    .then(() => {
      useDashboardStore.setState({ saving: false, saveError: null });
    })
    .catch((e: Error) => {
      useDashboardStore.setState({ saving: false, saveError: e.message });
    });
}

function scheduleSave(userId: string, screenId: number, dashboard: Dashboard) {
  if (pending && (pending.userId !== userId || pending.screenId !== screenId)) void flushSave();
  pending = { userId, screenId, dashboard };
  clearTimeout(timer);
  timer = setTimeout(flushSave, SAVE_DELAY_MS);
}

if (typeof window !== 'undefined') window.addEventListener('beforeunload', () => void flushSave());

// ---------- store ----------
interface DashboardState {
  currentUserId: string | null;
  /** The screens of `loadedFor`, in tab order; null while loading. */
  screens: Screen[] | null;
  /** The open screen. */
  screenId: number | null;
  /** Widgets of `loadedScreen`; null while loading. */
  dashboard: Dashboard | null;
  loadedFor: string | null;
  loadedScreen: number | null;
  loadError: string | null;
  saving: boolean;
  saveError: string | null;
  setCurrentUser: (userId: string) => void;
  /** Saves any pending change now. */
  saveNow: () => Promise<void>;
  /** Forgets the user and their screens (after signing out). */
  clear: () => void;
  /** Loads the user's screens, then opens the open one if it is still there, else the first. */
  load: (userId: string) => Promise<void>;
  /** Saves any pending change, then fetches the open screen again (e.g. after a widget was switched on or off). */
  reload: () => Promise<void>;
  /** Saves any pending change and opens another screen. */
  selectScreen: (screenId: number) => Promise<void>;
  /** Adds an empty screen and opens it; a blank name becomes "Screen n". Rejects with the server's reason. */
  createScreen: (name: string) => Promise<Screen>;
  /** Rejects with the server's reason (e.g. the name is taken). */
  renameScreen: (screenId: number, name: string) => Promise<void>;
  /** Moves a screen one place left (-1) or right (+1). */
  moveScreen: (screenId: number, by: -1 | 1) => Promise<void>;
  /** Deletes a screen and its widgets; opens a neighbour if it was the open one. */
  deleteScreen: (screenId: number) => Promise<void>;
  addWidget: (def: WidgetDefinition) => string | undefined;
  removeWidget: (instanceId: string) => void;
  /** Shows a widget on this screen as another visual; null goes back to the widget's own. */
  setVisual: (instanceId: string, visual: Visual | null) => void;
  updateLayout: (layout: readonly GridItem[]) => void;
  /** Replaces the open screen's widgets with the role's default widgets. */
  resetDashboard: () => Promise<void>;
}

export const useDashboardStore = create<DashboardState>()((set, get) => {
  /** Applies a local edit to the open screen and schedules the save. */
  const commit = (dashboard: Dashboard) => {
    const { loadedFor: userId, loadedScreen: screenId } = get();
    if (!userId || screenId == null) return;
    set({ dashboard });
    scheduleSave(userId, screenId, dashboard);
  };

  /** Fetches a screen's widgets, unless the user or the open screen changed meanwhile. */
  const openScreen = async (userId: string, screenId: number) => {
    set({ screenId, dashboard: null, loadedScreen: null, loadError: null });
    try {
      const dashboard = await fetchDashboard(userId, screenId);
      if (get().currentUserId === userId && get().screenId === screenId) set({ dashboard, loadedScreen: screenId });
    } catch (e) {
      if (get().currentUserId === userId && get().screenId === screenId) set({ loadError: (e as Error).message });
    }
  };

  /** Saves the new tab order; the server's answer is the order kept. */
  const saveOrder = async (userId: string, screens: Screen[]) => {
    set({ screens });
    try {
      const kept = await orderScreens(
        userId,
        screens.map((s) => s.id),
      );
      if (get().loadedFor === userId) set({ screens: kept, saveError: null });
    } catch (e) {
      set({ saveError: (e as Error).message });
    }
  };

  return {
    currentUserId: null,
    screens: null,
    screenId: null,
    dashboard: null,
    loadedFor: null,
    loadedScreen: null,
    loadError: null,
    saving: false,
    saveError: null,

    setCurrentUser: (userId) => {
      if (userId === get().currentUserId) return;
      void flushSave();
      set({ currentUserId: userId, screens: null, screenId: null, dashboard: null, loadedFor: null, loadedScreen: null });
    },

    saveNow: () => flushSave(),

    clear: () =>
      set({
        currentUserId: null,
        screens: null,
        screenId: null,
        dashboard: null,
        loadedFor: null,
        loadedScreen: null,
        loadError: null,
        saveError: null,
      }),

    load: async (userId) => {
      set({ loadError: null });
      try {
        const screens = await fetchScreens(userId);
        if (get().currentUserId !== userId) return;
        const open = screens.find((s) => s.id === get().screenId) ?? screens[0];
        set({ screens, loadedFor: userId });
        await openScreen(userId, open.id);
      } catch (e) {
        if (get().currentUserId === userId) set({ loadError: (e as Error).message });
      }
    },

    reload: async () => {
      const { loadedFor: userId, screenId } = get();
      if (!userId || screenId == null) return;
      await flushSave();
      await openScreen(userId, screenId);
    },

    selectScreen: async (screenId) => {
      const userId = get().loadedFor;
      if (!userId || screenId === get().screenId) return;
      void flushSave();
      await openScreen(userId, screenId);
    },

    createScreen: async (name) => {
      const userId = get().loadedFor;
      if (!userId) throw new Error('Not loaded yet');
      const screen = await createScreenApi(userId, name);
      if (get().loadedFor !== userId) return screen;
      set({ screens: [...(get().screens ?? []), screen] });
      void flushSave();
      await openScreen(userId, screen.id);
      return screen;
    },

    renameScreen: async (screenId, name) => {
      const userId = get().loadedFor;
      if (!userId) return;
      const renamed = await renameScreenApi(userId, screenId, name);
      if (get().loadedFor === userId) {
        set({ screens: (get().screens ?? []).map((s) => (s.id === screenId ? renamed : s)) });
      }
    },

    moveScreen: async (screenId, by) => {
      const userId = get().loadedFor;
      const screens = get().screens;
      if (!userId || !screens) return;
      const from = screens.findIndex((s) => s.id === screenId);
      const to = from + by;
      if (from < 0 || to < 0 || to >= screens.length) return;
      const next = [...screens];
      [next[from], next[to]] = [next[to], next[from]];
      await saveOrder(userId, next);
    },

    deleteScreen: async (screenId) => {
      const userId = get().loadedFor;
      const screens = get().screens;
      if (!userId || !screens) return;
      const wasOpen = get().screenId === screenId;
      if (wasOpen && pending?.screenId === screenId) {
        pending = null;
        clearTimeout(timer);
      }
      const left = await deleteScreenApi(userId, screenId);
      if (get().loadedFor !== userId) return;
      set({ screens: left });
      if (wasOpen) {
        // Open the screen that took its place, or the one before it when it was the last tab.
        const index = Math.min(
          screens.findIndex((s) => s.id === screenId),
          left.length - 1,
        );
        await openScreen(userId, left[Math.max(index, 0)].id);
      }
    },

    addWidget: (def) => {
      const dash = get().dashboard;
      if (!dash) return undefined;
      const instanceId = newInstanceId(def.id);
      const spot = findSpot(dash.layout, def.size.w, def.size.h);
      commit({
        widgets: [...dash.widgets, { instanceId, widgetId: def.id }],
        layout: [...dash.layout, { i: instanceId, ...spot, w: def.size.w, h: def.size.h }],
      });
      return instanceId;
    },

    removeWidget: (instanceId) => {
      const dash = get().dashboard;
      if (!dash) return;
      commit({
        widgets: dash.widgets.filter((w) => w.instanceId !== instanceId),
        layout: dash.layout.filter((l) => l.i !== instanceId),
      });
    },

    setVisual: (instanceId, visual) => {
      const dash = get().dashboard;
      if (!dash) return;
      commit({
        ...dash,
        widgets: dash.widgets.map((w) => (w.instanceId === instanceId ? { ...w, visual } : w)),
      });
    },

    updateLayout: (layout) => {
      const dash = get().dashboard;
      if (!dash) return;
      const next = layout.map(({ i, x, y, w, h }) => ({ i, x, y, w, h }));
      // The grid reports its layout on mount too; only save real changes.
      if (sameLayout(next, dash.layout)) return;
      commit({ ...dash, layout: next });
    },

    resetDashboard: async () => {
      const { loadedFor: userId, loadedScreen: screenId } = get();
      if (!userId || screenId == null) return;
      if (pending?.screenId === screenId) {
        pending = null;
        clearTimeout(timer);
      }
      try {
        const dashboard = await resetDashboardApi(userId, screenId);
        if (get().currentUserId === userId && get().screenId === screenId) set({ dashboard, saveError: null });
      } catch (e) {
        set({ saveError: (e as Error).message });
      }
    },
  };
});

const EMPTY: Dashboard = { widgets: [], layout: [] };

export const useCurrentDashboard = () => useDashboardStore((s) => s.dashboard ?? EMPTY);

/** The open screen, or undefined while loading. */
export const useCurrentScreen = () =>
  useDashboardStore((s) => s.screens?.find((screen) => screen.id === s.screenId));
