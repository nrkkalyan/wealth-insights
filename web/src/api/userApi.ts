// The signed-in user's screens (named dashboards, shown as tabs) and the widgets on each; only their own
// (who is signed in comes from sessionApi):
//   GET    /api/users/{id}/screens                  -> the screens in tab order (the first comes from the role template)
//   POST   /api/users/{id}/screens                  -> add an empty screen { name } (blank: "Screen n")
//   PUT    /api/users/{id}/screens                  -> put them in this order { screenIds }
//   PUT    /api/users/{id}/screens/{sid}            -> rename { name }
//   DELETE /api/users/{id}/screens/{sid}            -> delete it and its widgets (not the last); returns those left
//   GET    /api/users/{id}/screens/{sid}/dashboard  -> the screen's widgets and layout
//   PUT    /api/users/{id}/screens/{sid}/dashboard  -> save them
//   DELETE /api/users/{id}/screens/{sid}/dashboard  -> reset to the role template; returns the new dashboard
import type { Visual } from '../widgets/types';
import { apiFetch } from './client';

export interface AppUser {
  id: string;
  name: string;
  /** Their job, shown under their name; it also picks their default widgets. */
  role: string;
  initials: string;
  /** What they may do: an access role code (admin, business). */
  accessRole: string;
  accessRoleLabel: string;
  /** Admins may manage widgets (switch, build, edit) where widget admin is on; business users never. */
  canManageWidgets: boolean;
}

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
  /** How this user shows the widget ("Show as"); absent or null shows the widget's own visual. */
  visual?: Visual | null;
}

export interface Dashboard {
  widgets: WidgetInstance[];
  layout: GridItem[];
}

export interface Screen {
  id: number;
  name: string;
}

const enc = encodeURIComponent;
const screensPath = (userId: string) => `/users/${enc(userId)}/screens`;
const dashboardPath = (userId: string, screenId: number) => `${screensPath(userId)}/${screenId}/dashboard`;

export const fetchScreens = (userId: string) => apiFetch<Screen[]>(screensPath(userId));

export const createScreen = (userId: string, name: string) =>
  apiFetch<Screen>(screensPath(userId), { method: 'POST', body: JSON.stringify({ name }) });

export const renameScreen = (userId: string, screenId: number, name: string) =>
  apiFetch<Screen>(`${screensPath(userId)}/${screenId}`, { method: 'PUT', body: JSON.stringify({ name }) });

export const orderScreens = (userId: string, screenIds: number[]) =>
  apiFetch<Screen[]>(screensPath(userId), { method: 'PUT', body: JSON.stringify({ screenIds }) });

export const deleteScreen = (userId: string, screenId: number) =>
  apiFetch<Screen[]>(`${screensPath(userId)}/${screenId}`, { method: 'DELETE' });

export const fetchDashboard = (userId: string, screenId: number) =>
  apiFetch<Dashboard>(dashboardPath(userId, screenId));

export const saveDashboard = (userId: string, screenId: number, dashboard: Dashboard) =>
  apiFetch<Dashboard>(dashboardPath(userId, screenId), { method: 'PUT', body: JSON.stringify(dashboard) });

export const resetDashboard = (userId: string, screenId: number) =>
  apiFetch<Dashboard>(dashboardPath(userId, screenId), { method: 'DELETE' });
