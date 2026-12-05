export type Entity = 'Customer' | 'Account' | 'Portfolio' | 'Holdings' | 'Instrument';

export type ValueFormat = 'currency' | 'signedCurrency' | 'number' | 'percent' | 'signedPercent' | 'text' | 'date';

export interface ColumnSpec {
  key: string;
  header: string;
  format?: ValueFormat;
}

export type Row = Record<string, string | number>;

/** Underlying records behind a widget, shown in the details panel and maximized view. */
export interface DetailSet {
  title: string;
  columns: ColumnSpec[];
  rows: Row[];
}

export type Status = 'good' | 'warning' | 'critical';

export type WidgetData =
  | { kind: 'kpi'; value: number; format: ValueFormat; caption?: string; status?: Status; statusLabel?: string }
  | { kind: 'category'; items: { label: string; value: number }[]; format: ValueFormat }
  | { kind: 'series'; points: { label: string; value: number }[]; format: ValueFormat }
  | { kind: 'table'; columns: ColumnSpec[]; rows: Row[]; drillKey?: string };

export type Visual = 'kpi' | 'bar' | 'hbar' | 'donut' | 'line' | 'table';

export interface WidgetDefinition {
  id: string;
  title: string;
  description: string;
  entity: Entity;
  visual: Visual;
  /** Default and minimum size in grid units (12 columns, 40px rows). */
  size: { w: number; h: number; minW: number; minH: number };
  /** Equivalent of GET /api/widgets/{id}/data */
  load: () => WidgetData;
  /** Equivalent of GET /api/widgets/{id}/details?category=… */
  details: (category?: string) => DetailSet;
}
