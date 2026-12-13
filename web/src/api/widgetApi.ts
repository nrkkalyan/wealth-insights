// Widget endpoints of the Spring Boot API:
//   GET /api/widgets[?all=true]            -> catalog (all=true adds disabled widgets; widget admin only)
//   PUT /api/widgets/{id}/enabled          -> switch a widget on or off (widget admin only)
//   GET /api/widget-entities               -> catalog groups, in order
//   GET /api/widgets/{id}/data             -> what the widget draws
//   GET /api/widgets/{id}/details?category -> the records behind it
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { DetailSet, Entity, VisualOption, WidgetData, WidgetDefinition } from '../widgets/types';
import { apiFetch } from './client';
import { useDashboardStore } from '../state/dashboardStore';
import { useWidgetAdmin } from '../state/useWidgetAdmin';

const enc = encodeURIComponent;

export const fetchWidgetCatalog = (all: boolean) => apiFetch<WidgetDefinition[]>(`/widgets${all ? '?all=true' : ''}`);

export const setWidgetEnabled = (widgetId: string, enabled: boolean) =>
  apiFetch<WidgetDefinition>(`/widgets/${enc(widgetId)}/enabled`, { method: 'PUT', body: JSON.stringify({ enabled }) });

export const fetchWidgetEntities = () => apiFetch<Entity[]>('/widget-entities');
export const fetchWidgetVisuals = () => apiFetch<VisualOption[]>('/widget-visuals');

const fetchWidgetData = (widgetId: string) => apiFetch<WidgetData>(`/widgets/${enc(widgetId)}/data`);

const fetchWidgetDetails = (widgetId: string, category?: string) =>
  apiFetch<DetailSet>(`/widgets/${enc(widgetId)}/details${category ? `?category=${enc(category)}` : ''}`);

export const widgetDataKey = (widgetId: string) => ['widget', widgetId, 'data'] as const;

/**
 * The widget catalog. For an admin, where widget admin is on, it includes disabled widgets, so they can be switched on.
 * It only changes when a widget is switched, which refetches it, so it is otherwise fetched once.
 */
export function useWidgetCatalog() {
  const all = useWidgetAdmin();
  const userId = useDashboardStore((s) => s.currentUserId);
  return useQuery({
    // Per user: what the catalog holds depends on whether they may manage widgets.
    queryKey: ['widgets', all, userId],
    queryFn: () => fetchWidgetCatalog(all),
    staleTime: Infinity,
    enabled: !!userId,
  });
}

/** The catalog's groups, in display order. Fetched once. */
export const useWidgetEntities = () =>
  useQuery({ queryKey: ['widget-entities'], queryFn: fetchWidgetEntities, staleTime: Infinity });

/** Every visual, with when it suits a widget. */
export const useWidgetVisuals = () =>
  useQuery({ queryKey: ['widget-visuals'], queryFn: fetchWidgetVisuals, staleTime: Infinity });

/** Catalog as a list plus a lookup by id (empty until loaded). */
export function useWidgetDefs() {
  const { data } = useWidgetCatalog();
  return useMemo(() => {
    const list = data ?? [];
    const byId = new Map(list.map((w) => [w.id, w]));
    return { list, get: (id: string | null | undefined) => (id ? byId.get(id) : undefined) };
  }, [data]);
}

export const useWidgetData = (widgetId: string) =>
  useQuery({ queryKey: widgetDataKey(widgetId), queryFn: () => fetchWidgetData(widgetId) });

export const useWidgetDetails = (widgetId: string | undefined, category?: string) =>
  useQuery({
    queryKey: ['widget', widgetId, 'details', category ?? null],
    queryFn: () => fetchWidgetDetails(widgetId!, category),
    enabled: !!widgetId,
  });
