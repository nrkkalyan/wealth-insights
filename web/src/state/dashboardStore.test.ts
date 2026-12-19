import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Dashboard, Screen } from '../api/userApi';
import type { WidgetDefinition } from '../widgets/types';

// The store talks to the API through api/userApi; here that module is replaced, so no server is needed.
vi.mock('../api/userApi', () => ({
  fetchScreens: vi.fn(),
  fetchDashboard: vi.fn(),
  saveDashboard: vi.fn(),
  createScreen: vi.fn(),
  renameScreen: vi.fn(),
  orderScreens: vi.fn(),
  deleteScreen: vi.fn(),
  resetDashboard: vi.fn(),
}));

const api = await import('../api/userApi');
const { useDashboardStore } = await import('./dashboardStore');
const store = () => useDashboardStore.getState();

const SCREENS: Screen[] = [
  { id: 1, name: 'Main' },
  { id: 2, name: 'Risk' },
  { id: 3, name: 'Clients' },
];

const def = (id: string, w: number, h: number): WidgetDefinition => ({
  id,
  title: id,
  description: '',
  entity: 'Customer',
  visual: 'bar',
  visualLabel: 'Bar chart',
  dataKind: 'category',
  additive: true,
  visuals: ['bar'],
  size: { w, h, minW: 2, minH: 2 },
  enabled: true,
  custom: false,
});

/** Signs in u1 with a screen holding one 6x4 widget in the top-left corner. */
async function loadWith(dashboard: Dashboard = {
  widgets: [{ instanceId: 'a--1', widgetId: 'a' }],
  layout: [{ i: 'a--1', x: 0, y: 0, w: 6, h: 4 }],
}) {
  vi.mocked(api.fetchScreens).mockResolvedValue(SCREENS);
  vi.mocked(api.fetchDashboard).mockResolvedValue(dashboard);
  store().setCurrentUser('u1');
  await store().load('u1');
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(api.saveDashboard).mockResolvedValue(undefined as never);
});

afterEach(async () => {
  await store().saveNow();
  store().clear();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('loading', () => {
  it('opens the first screen and its widgets', async () => {
    await loadWith();
    expect(store().screens).toEqual(SCREENS);
    expect(store().screenId).toBe(1);
    expect(store().dashboard?.widgets).toHaveLength(1);
    expect(api.fetchDashboard).toHaveBeenCalledWith('u1', 1);
  });

  it('reports a load error', async () => {
    vi.mocked(api.fetchScreens).mockRejectedValue(new Error('boom'));
    store().setCurrentUser('u1');
    await store().load('u1');
    expect(store().loadError).toBe('boom');
  });
});

describe('adding and removing widgets', () => {
  it('places a new widget in the first free spot, row by row', async () => {
    await loadWith();
    const right = store().addWidget(def('b', 6, 4))!;
    const below = store().addWidget(def('c', 12, 3))!;
    const layout = store().dashboard!.layout;
    expect(layout.find((l) => l.i === right)).toMatchObject({ x: 6, y: 0, w: 6, h: 4 });
    expect(layout.find((l) => l.i === below)).toMatchObject({ x: 0, y: 4, w: 12, h: 3 });
    expect(right).toMatch(/^b--/);
  });

  it('gives the same widget a new instance id each time it is added', async () => {
    await loadWith();
    const first = store().addWidget(def('b', 3, 3));
    const second = store().addWidget(def('b', 3, 3));
    expect(first).not.toBe(second);
  });

  it('removes the widget and its place in the layout', async () => {
    await loadWith();
    store().removeWidget('a--1');
    expect(store().dashboard).toEqual({ widgets: [], layout: [] });
  });
});

describe('saving', () => {
  it('saves once after a short pause, with the latest state', async () => {
    await loadWith();
    store().addWidget(def('b', 3, 3));
    store().removeWidget('a--1');
    expect(api.saveDashboard).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(500);
    expect(api.saveDashboard).toHaveBeenCalledTimes(1);
    const [, screenId, saved] = vi.mocked(api.saveDashboard).mock.calls[0];
    expect(screenId).toBe(1);
    expect(saved.widgets.map((w) => w.widgetId)).toEqual(['b']);
  });

  it('does not save when the grid reports the layout it already has', async () => {
    await loadWith();
    store().updateLayout([{ i: 'a--1', x: 0, y: 0, w: 6, h: 4 }]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.saveDashboard).not.toHaveBeenCalled();
  });

  it('keeps the error when a save fails', async () => {
    await loadWith();
    vi.mocked(api.saveDashboard).mockRejectedValue(new Error('offline'));
    store().removeWidget('a--1');
    await vi.advanceTimersByTimeAsync(500);
    expect(store().saveError).toBe('offline');
  });

  it('stores the "Show as" visual on the instance', async () => {
    await loadWith();
    store().setVisual('a--1', 'donut');
    expect(store().dashboard!.widgets[0].visual).toBe('donut');
  });
});

describe('screens', () => {
  it('opens the screen that takes the place of a deleted open screen', async () => {
    await loadWith();
    await store().selectScreen(2);
    vi.mocked(api.deleteScreen).mockResolvedValue([SCREENS[0], SCREENS[2]]);
    await store().deleteScreen(2);
    expect(store().screens!.map((s) => s.id)).toEqual([1, 3]);
    expect(store().screenId).toBe(3);
  });

  it('opens the one before when the last tab is deleted', async () => {
    await loadWith();
    await store().selectScreen(3);
    vi.mocked(api.deleteScreen).mockResolvedValue([SCREENS[0], SCREENS[1]]);
    await store().deleteScreen(3);
    expect(store().screenId).toBe(2);
  });

  it('moves a screen and keeps the order the server answers', async () => {
    await loadWith();
    vi.mocked(api.orderScreens).mockResolvedValue([SCREENS[1], SCREENS[0], SCREENS[2]]);
    await store().moveScreen(2, -1);
    expect(api.orderScreens).toHaveBeenCalledWith('u1', [2, 1, 3]);
    expect(store().screens!.map((s) => s.id)).toEqual([2, 1, 3]);
  });

  it('does not move the first screen further left', async () => {
    await loadWith();
    await store().moveScreen(1, -1);
    expect(api.orderScreens).not.toHaveBeenCalled();
  });

  it('adds a new screen and opens it', async () => {
    await loadWith();
    vi.mocked(api.createScreen).mockResolvedValue({ id: 4, name: 'New' });
    await store().createScreen('New');
    expect(store().screens!.map((s) => s.id)).toEqual([1, 2, 3, 4]);
    expect(store().screenId).toBe(4);
  });
});
