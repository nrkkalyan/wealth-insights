// GET /api/settings: the public rows of the app_setting table, as key -> value.
import { useQuery } from '@tanstack/react-query';
import { configureFormats } from '../lib/format';
import { apiFetch } from './client';

export interface AppSettings {
  'app.name': string;
  'app.data-note': string;
  'display.locale': string;
  'display.currency': string;
  /** 'true' where widgets can be switched on and off from the page (dev and test; not prod). */
  'widgets.admin-enabled': string;
}

/** Loads the settings and applies the ones that are not rendered by a component: number formats and the tab title. */
export async function fetchSettings() {
  const settings = await apiFetch<AppSettings>('/settings');
  configureFormats(settings['display.locale'], settings['display.currency']);
  document.title = settings['app.name'];
  return settings;
}

/** Whether this environment allows managing widgets at all; whether the user may is useWidgetAdmin(). */
export const isWidgetAdminEnabled = (s: AppSettings | undefined) => s?.['widgets.admin-enabled'] === 'true';

/** Application settings. They do not change while the app runs, so they are fetched once. */
export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: fetchSettings, staleTime: Infinity });
