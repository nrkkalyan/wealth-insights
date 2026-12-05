// Data access layer. Today it reads the in-browser mock; later swap these two
// functions for fetch('/api/widgets/{id}/data') and fetch('/api/widgets/{id}/details').
import { useQuery } from '@tanstack/react-query';
import { getWidget } from '../widgets/registry';
import type { DetailSet, WidgetData } from '../widgets/types';

const latency = () => new Promise((r) => setTimeout(r, 150 + Math.random() * 250));

async function fetchWidgetData(widgetId: string): Promise<WidgetData> {
  await latency();
  const def = getWidget(widgetId);
  if (!def) throw new Error(`Unknown widget: ${widgetId}`);
  return def.load();
}

async function fetchWidgetDetails(widgetId: string, category?: string): Promise<DetailSet> {
  await latency();
  const def = getWidget(widgetId);
  if (!def) throw new Error(`Unknown widget: ${widgetId}`);
  return def.details(category);
}

export const widgetDataKey = (widgetId: string) => ['widget', widgetId, 'data'] as const;

export const useWidgetData = (widgetId: string) =>
  useQuery({ queryKey: widgetDataKey(widgetId), queryFn: () => fetchWidgetData(widgetId) });

export const useWidgetDetails = (widgetId: string | undefined, category?: string) =>
  useQuery({
    queryKey: ['widget', widgetId, 'details', category ?? null],
    queryFn: () => fetchWidgetDetails(widgetId!, category),
    enabled: !!widgetId,
  });
