// Widget builder endpoints of the Spring Boot API (widget admin only):
//   GET    /api/widget-builder/options                     -> sources and their fields, aggregates, visuals
//   GET    /api/widget-builder/sources/{s}/values?field=f  -> the values a filter on f can take
//   POST   /api/widget-builder/preview                     -> what a spec would show, and its SQL
//   GET    /api/widget-builder/widgets                     -> the custom widgets
//   POST   /api/widget-builder/widgets                     -> create one
//   PUT    /api/widget-builder/widgets/{id}                -> change one
//   DELETE /api/widget-builder/widgets/{id}                -> delete one
//   GET    /api/widget-builder/widgets/{id}/changeset      -> Liquibase changeset that adds it elsewhere
import { useQuery } from '@tanstack/react-query';
import type { ValueFormat, Visual, VisualOption, WidgetData } from '../widgets/types';
import { apiFetch, apiFetchText } from './client';

export type FieldRole = 'dimension' | 'measure' | 'date' | 'attribute';

export interface SourceField {
  name: string;
  label: string;
  role: FieldRole;
  format?: ValueFormat;
  /** Other words for it, besides its label, that the chat assistant understands. */
  synonyms?: string[];
}

export interface BuilderOptions {
  /** synonyms: other words for the source, besides its label, that the chat assistant understands. */
  sources: { code: string; label: string; entity: string; synonyms: string[]; fields: SourceField[] }[];
  /** additive: results add up to a total (count, sum), so part-of-whole visuals suit them. */
  aggregates: { code: string; label: string; needsField: boolean; additive: boolean }[];
  /** The visuals the builder can make, with when each suits a widget. */
  visuals: VisualOption[];
}

/** How a custom widget is built; see WidgetSpec.java for which parts each kind of visual uses. */
export interface WidgetSpec {
  source: string;
  visual: Visual;
  aggregate?: string | null;
  measureField?: string | null;
  groupField?: string | null;
  dateField?: string | null;
  filterField?: string | null;
  filterValue?: string | null;
  tableColumns?: string[];
  sortField?: string | null;
  sortDesc?: boolean;
  limit?: number | null;
}

export interface CustomWidget {
  id?: string;
  title: string;
  description: string;
  enabled: boolean;
  spec: WidgetSpec;
}

export interface Preview {
  data: WidgetData;
  dataKind: WidgetData['kind'];
  sql: string;
}

const enc = encodeURIComponent;
const BASE = '/widget-builder';

export const useBuilderOptions = () =>
  useQuery({
    queryKey: ['builder', 'options'],
    queryFn: () => apiFetch<BuilderOptions>(`${BASE}/options`),
    staleTime: Infinity,
  });

export const useFilterValues = (source: string, field: string | null | undefined) =>
  useQuery({
    queryKey: ['builder', 'values', source, field],
    queryFn: () => apiFetch<string[]>(`${BASE}/sources/${enc(source)}/values?field=${enc(field!)}`),
    enabled: !!field,
    staleTime: 60_000,
  });

export const fetchPreview = (spec: WidgetSpec) =>
  apiFetch<Preview>(`${BASE}/preview`, { method: 'POST', body: JSON.stringify(spec) });

export const useCustomWidgets = () =>
  useQuery({ queryKey: ['builder', 'widgets'], queryFn: () => apiFetch<CustomWidget[]>(`${BASE}/widgets`) });

export const saveCustomWidget = (w: CustomWidget) =>
  w.id
    ? apiFetch<CustomWidget>(`${BASE}/widgets/${enc(w.id)}`, { method: 'PUT', body: JSON.stringify(w) })
    : apiFetch<CustomWidget>(`${BASE}/widgets`, { method: 'POST', body: JSON.stringify(w) });

export const deleteCustomWidget = (id: string) => apiFetch<void>(`${BASE}/widgets/${enc(id)}`, { method: 'DELETE' });

export const fetchChangeset = (id: string) => apiFetchText(`${BASE}/widgets/${enc(id)}/changeset`);
