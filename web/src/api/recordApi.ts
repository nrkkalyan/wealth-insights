// GET /api/records/{view}/{id}: one customer or account in full (record_view and record_view_section tables).
import { useQuery } from '@tanstack/react-query';
import type { ColumnSpec, Visual, WidgetData } from '../widgets/types';
import { apiFetch } from './client';

export interface RecordView {
  view: string;
  entity: string;
  id: string;
  title: string;
  subtitle?: string;
  /** The header's labelled fields; their values are in record, under each field's key. */
  fields: ColumnSpec[];
  record: Record<string, string | number | null>;
  sections: { title: string; visual: Visual; data: WidgetData }[];
}

const enc = encodeURIComponent;

export const useRecordView = (view: string, id: string) =>
  useQuery({
    queryKey: ['record', view, id],
    queryFn: () => apiFetch<RecordView>(`/records/${enc(view)}/${enc(id)}`),
  });
