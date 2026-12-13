// Widget editor endpoints of the Spring Boot API (widget admin only). The editor changes the widgets that come with
// the app, SQL included; widgets made with the widget builder are changed in the builder.
//   GET  /api/widget-editor/options                 -> record types, visuals and record views to pick from
//   GET  /api/widget-editor/widgets/{id}            -> a widget with its SQL and columns
//   POST /api/widget-editor/preview                 -> what the widget would show with the changes
//   PUT  /api/widget-editor/widgets/{id}            -> save the changes (both queries must run and fit)
//   GET  /api/widget-editor/widgets/{id}/changeset  -> Liquibase changeset that brings the widget to prod
import { useQuery } from '@tanstack/react-query';
import type {
  ColumnLink,
  ColumnSpec,
  DetailSet,
  Status,
  ValueFormat,
  Visual,
  VisualOption,
  WidgetData,
} from '../widgets/types';
import { apiFetch, apiFetchText } from './client';

export interface EditorOptions {
  entities: string[];
  /** Every visual, with when it suits a widget. */
  visuals: VisualOption[];
  recordViews: { code: string; entity: string }[];
}

export interface StatusBand {
  /** From this value upwards the band applies; null: no lower bound. */
  fromValue: number | null;
  status: Status;
  label: string;
}

export interface WidgetEdit {
  id?: string;
  custom?: boolean;
  title: string;
  description: string;
  entity: string;
  visual: Visual;
  valueFormat: ValueFormat | null;
  size: { w: number; h: number; minW: number; minH: number };
  dataQuery: string;
  tableColumns: ColumnSpec[];
  tableRowLink: ColumnLink | null;
  statusBands: StatusBand[];
  /** The category values add up to a total, so part-of-whole visuals (pie, donut, treemap, ...) suit the widget. */
  additive: boolean;
  detailTitle: string;
  detailQuery: string;
  detailColumns: ColumnSpec[];
  detailRowLink: ColumnLink | null;
}

export interface EditPreview {
  data: WidgetData | null;
  dataError: string | null;
  /** The column keys the widget query returns. */
  dataColumns: string[];
  detail: DetailSet | null;
  detailError: string | null;
  detailColumns: string[];
  detailRowCount: number;
}

/** The value formats the page can show (lib/format.ts), as the editor names them. */
export const FORMAT_LABELS: Record<ValueFormat, string> = {
  currency: 'Currency',
  signedCurrency: 'Currency, with sign',
  number: 'Number',
  percent: 'Percent',
  signedPercent: 'Percent, with sign',
  text: 'Text',
  date: 'Date',
};

export const STATUS_LABELS: Record<Status, string> = { good: 'Good', warning: 'Warning', critical: 'Critical' };

const enc = encodeURIComponent;
const BASE = '/widget-editor';

export const useEditorOptions = () =>
  useQuery({
    queryKey: ['editor', 'options'],
    queryFn: () => apiFetch<EditorOptions>(`${BASE}/options`),
    staleTime: Infinity,
  });

export const useEditableWidget = (id: string) =>
  useQuery({
    queryKey: ['editor', 'widget', id],
    queryFn: () => apiFetch<WidgetEdit>(`${BASE}/widgets/${enc(id)}`),
    enabled: id !== '',
    gcTime: 0,
  });

export const fetchEditPreview = (w: WidgetEdit) =>
  apiFetch<EditPreview>(`${BASE}/preview`, { method: 'POST', body: JSON.stringify(w) });

export const saveWidgetEdit = (id: string, w: WidgetEdit) =>
  apiFetch<WidgetEdit>(`${BASE}/widgets/${enc(id)}`, { method: 'PUT', body: JSON.stringify(w) });

export const fetchEditChangeset = (id: string) => apiFetchText(`${BASE}/widgets/${enc(id)}/changeset`);
