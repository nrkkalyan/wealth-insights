// The signed-in user's dashboard (only their own; who is signed in comes from sessionApi):
//   GET    /api/users/{id}/dashboard   -> the user's dashboard (built from the role template the first time)
//   PUT    /api/users/{id}/dashboard   -> save it
//   DELETE /api/users/{id}/dashboard   -> reset to the role template; returns the new dashboard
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

const enc = encodeURIComponent;

export const fetchDashboard = (userId: string) => apiFetch<Dashboard>(`/users/${enc(userId)}/dashboard`);

export const saveDashboard = (userId: string, dashboard: Dashboard) =>
  apiFetch<Dashboard>(`/users/${enc(userId)}/dashboard`, { method: 'PUT', body: JSON.stringify(dashboard) });

export const resetDashboard = (userId: string) =>
  apiFetch<Dashboard>(`/users/${enc(userId)}/dashboard`, { method: 'DELETE' });
