// Shapes returned by the Spring Boot API (see api/src/main/java/com/omega/insights/widget).
/** A catalog group, from GET /api/widget-entities (the widget_entity table). */
export type Entity = string;

export type ValueFormat = 'currency' | 'signedCurrency' | 'number' | 'percent' | 'signedPercent' | 'text' | 'date';

/** A cell that opens a record view: view is a record view code (customer, account), key the row key holding the id. */
export interface ColumnLink {
  view: string;
  key: string;
}

export interface ColumnSpec {
  key: string;
  header: string;
  format?: ValueFormat;
  link?: ColumnLink;
}

export type Row = Record<string, string | number>;

/** Underlying records behind a widget, shown in the details panel and maximized view. */
export interface DetailSet {
  title: string;
  columns: ColumnSpec[];
  rows: Row[];
  /** A click anywhere on a row opens this record view (customer tables). */
  rowLink?: ColumnLink;
}

export type Status = 'good' | 'warning' | 'critical';

export type WidgetData =
  | { kind: 'kpi'; value: number; format: ValueFormat; caption?: string; status?: Status; statusLabel?: string }
  | { kind: 'category'; items: { label: string; value: number }[]; format: ValueFormat }
  | { kind: 'series'; points: { label: string; value: number }[]; format: ValueFormat }
  | { kind: 'table'; columns: ColumnSpec[]; rows: Row[]; rowLink?: ColumnLink };

export type Visual = 'kpi' | 'bar' | 'hbar' | 'donut' | 'line' | 'table';

/** A catalog entry, as returned by GET /api/widgets. Its data comes from GET /api/widgets/{id}/data. */
export interface WidgetDefinition {
  id: string;
  title: string;
  description: string;
  entity: Entity;
  visual: Visual;
  /** How the catalog names the visual, e.g. "Bar chart". */
  visualLabel: string;
  /** Default and minimum size in grid units (12 columns, 40px rows). */
  size: { w: number; h: number; minW: number; minH: number };
  /** Disabled widgets are hidden from the catalog and dashboards; only widget admin sees them. */
  enabled: boolean;
  /** Made with the widget builder; it can be changed and deleted there. */
  custom: boolean;
}
