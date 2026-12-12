// User and dashboard endpoints of the Spring Boot API:
//   GET    /api/users                  -> demo users
//   GET    /api/users/{id}/dashboard   -> the user's dashboard (built from the role template the first time)
//   PUT    /api/users/{id}/dashboard   -> save it
//   DELETE /api/users/{id}/dashboard   -> reset to the role template; returns the new dashboard
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './client';

export interface AppUser {
  id: string;
  name: string;
  role: string;
  initials: string;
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
}

export interface Dashboard {
  widgets: WidgetInstance[];
  layout: GridItem[];
}

const enc = encodeURIComponent;

export const fetchUsers = () => apiFetch<AppUser[]>('/users');

export const fetchDashboard = (userId: string) => apiFetch<Dashboard>(`/users/${enc(userId)}/dashboard`);

export const saveDashboard = (userId: string, dashboard: Dashboard) =>
  apiFetch<Dashboard>(`/users/${enc(userId)}/dashboard`, { method: 'PUT', body: JSON.stringify(dashboard) });

export const resetDashboard = (userId: string) =>
  apiFetch<Dashboard>(`/users/${enc(userId)}/dashboard`, { method: 'DELETE' });

export const useUsers = () => useQuery({ queryKey: ['users'], queryFn: fetchUsers, staleTime: Infinity });
