import type { DataKind, ValueFormat, Visual, VisualOption, WidgetData } from './types';

// The same rules as VisualOption.unsuitableFor on the server: a visual suits a widget when it draws the widget's kind
// of data, part-of-whole visuals only get values that add up, and scales need the KPI's status bands.
const NOT_PARTS = new Set<ValueFormat | null | undefined>(['signedCurrency', 'signedPercent', 'percent']);

export interface WidgetTraits {
  dataKind: DataKind;
  additive: boolean;
  format?: ValueFormat | null;
  /** How many status bands the KPI has. */
  bands: number;
}

/** Why this visual does not suit the widget, or null when it does. */
export function unsuitable(v: VisualOption, w: WidgetTraits): string | null {
  if (v.dataKind !== w.dataKind) return `${v.label} draws ${v.dataKind} data; this widget has ${w.dataKind} data`;
  if (v.partOfWhole && (!w.additive || NOT_PARTS.has(w.format))) {
    return `${v.label} shows parts of a whole, and this widget's values do not add up to one`;
  }
  if (v.needsStatusBands && (w.bands < 2 || NOT_PARTS.has(w.format))) {
    return `${v.label} draws its scale from status bands: it needs at least two, and values that cannot be negative`;
  }
  return null;
}

/** Whether the visual can draw this data as it is now: not too many categories, and positive parts of a whole. */
export function fitsData(v: VisualOption, data: WidgetData | undefined): boolean {
  if (!data || data.kind !== v.dataKind) return true;
  if (data.kind === 'category') {
    if (v.maxItems != null && data.items.length > v.maxItems) return false;
    if (v.partOfWhole && !data.items.some((i) => i.value > 0)) return false;
    if (v.partOfWhole && data.items.some((i) => i.value < 0)) return false;
  }
  if (data.kind === 'kpi' && v.needsStatusBands) return (data.bands?.length ?? 0) >= 2 && data.value >= 0;
  return true;
}

/** The visuals to offer, in display order: those in `codes` that fit the data, always with `own` among them. */
export function offeredVisuals(
  options: VisualOption[],
  codes: Visual[],
  own: Visual,
  data: WidgetData | undefined,
): VisualOption[] {
  return options.filter((v) => v.code === own || (codes.includes(v.code) && fitsData(v, data)));
}
