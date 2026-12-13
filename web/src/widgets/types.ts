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

/** From fromValue upwards (null: no lower bound) a KPI shows this status. */
export interface StatusBand {
  fromValue: number | null;
  status: Status;
  label: string;
}

export type WidgetData =
  | {
      kind: 'kpi';
      value: number;
      format: ValueFormat;
      caption?: string;
      status?: Status;
      statusLabel?: string;
      /** The KPI's status bands, when it has any: gauge and bullet draw their scale from them. */
      bands?: StatusBand[];
    }
  | { kind: 'category'; items: { label: string; value: number }[]; format: ValueFormat }
  | { kind: 'series'; points: { label: string; value: number }[]; format: ValueFormat }
  | { kind: 'table'; columns: ColumnSpec[]; rows: Row[]; rowLink?: ColumnLink };

export type Visual =
  | 'kpi'
  | 'gauge'
  | 'bullet'
  | 'bar'
  | 'hbar'
  | 'lollipop'
  | 'donut'
  | 'pie'
  | 'treemap'
  | 'waffle'
  | 'pareto'
  | 'line'
  | 'area'
  | 'step'
  | 'table';

export type DataKind = WidgetData['kind'];

/** A way to draw a widget's data, and when it suits a widget (GET /api/widget-visuals, the widget_visual table). */
export interface VisualOption {
  code: Visual;
  label: string;
  dataKind: DataKind;
  /** Shows shares of a total: the widget's values must add up and be positive. */
  partOfWhole: boolean;
  /** Most categories it can draw (each needs its own colour); null for any number. */
  maxItems: number | null;
  /** Draws a scale from the KPI's status bands. */
  needsStatusBands: boolean;
}

/** A catalog entry, as returned by GET /api/widgets. Its data comes from GET /api/widgets/{id}/data. */
export interface WidgetDefinition {
  id: string;
  title: string;
  description: string;
  entity: Entity;
  visual: Visual;
  /** How the catalog names the visual, e.g. "Bar chart". */
  visualLabel: string;
  dataKind: DataKind;
  /** Its category values add up to a total, so part-of-whole visuals suit it. */
  additive: boolean;
  /** The visuals that suit it by its definition, its own among them, in display order ("Show as"). */
  visuals: Visual[];
  /** Default and minimum size in grid units (12 columns, 40px rows). */
  size: { w: number; h: number; minW: number; minH: number };
  /** Disabled widgets are hidden from the catalog and dashboards; only widget admin sees them. */
  enabled: boolean;
  /** Made with the widget builder; it can be changed and deleted there. */
  custom: boolean;
}
