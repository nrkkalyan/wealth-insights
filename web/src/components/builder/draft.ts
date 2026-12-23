// The widget being edited in the builder, and how its spec is kept to the parts its visual uses.
import type { BuilderOptions, CustomWidget, WidgetSpec } from '../../api/builderApi';
import type { Visual } from '../../widgets/types';

export function newDraft(options: BuilderOptions): CustomWidget {
  return {
    title: '',
    description: '',
    enabled: true,
    spec: {
      source: options.sources[0]?.code ?? '',
      visual: options.visuals[0]?.code ?? 'kpi',
      aggregate: options.aggregates[0]?.code ?? null,
      sortDesc: true,
      tableColumns: [],
    },
  };
}

/** A new source has other fields: keep the visual and the aggregate, drop the rest. */
export const changeSource = (spec: WidgetSpec, source: string): WidgetSpec => ({
  source,
  visual: spec.visual,
  aggregate: spec.aggregate,
  sortDesc: true,
  tableColumns: [],
});

/** The limit means categories, months or rows depending on the visual, so it is reset with it. */
export const changeVisual = (spec: WidgetSpec, visual: Visual): WidgetSpec => ({ ...spec, visual, limit: null });

/** The spec with only the parts its visual uses, as it is sent to the API. */
export function cleanSpec(spec: WidgetSpec, options: BuilderOptions): WidgetSpec {
  const kind = options.visuals.find((v) => v.code === spec.visual)?.dataKind;
  const needsField = options.aggregates.find((a) => a.code === spec.aggregate)?.needsField ?? false;
  const filter = spec.filterField ? { filterField: spec.filterField, filterValue: spec.filterValue ?? null } : {};
  const base = { source: spec.source, visual: spec.visual, ...filter };
  const measure = { aggregate: spec.aggregate ?? null, measureField: needsField ? (spec.measureField ?? null) : null };
  const limit = spec.limit ?? null;
  switch (kind) {
    case 'kpi':
      return { ...base, ...measure };
    case 'category':
      return { ...base, ...measure, groupField: spec.groupField ?? null, limit };
    case 'series':
      return { ...base, ...measure, dateField: spec.dateField ?? null, limit };
    case 'table':
      return {
        ...base,
        tableColumns: spec.tableColumns ?? [],
        sortField: spec.sortField ?? null,
        sortDesc: spec.sortDesc ?? true,
        limit,
      };
    default:
      return base;
  }
}

/**
 * What the spec still needs before it can be previewed (as the API would answer "Pick a grouping"), or null. The
 * preview waits for it instead of asking the API, which would answer 400 while the admin is still choosing.
 */
export function missingChoice(spec: WidgetSpec, options: BuilderOptions): string | null {
  const kind = options.visuals.find((v) => v.code === spec.visual)?.dataKind;
  const needsField = options.aggregates.find((a) => a.code === spec.aggregate)?.needsField ?? false;
  if (kind === 'table') return spec.tableColumns?.length ? null : "Pick the table's columns";
  if (needsField && !spec.measureField) return 'Pick an amount';
  if (kind === 'category' && !spec.groupField) return 'Pick a grouping';
  if (kind === 'series' && !spec.dateField) return 'Pick a date';
  return null;
}

/** Two drafts are the same when what would be saved is the same. */
export const sameDraft = (a: CustomWidget, b: CustomWidget, options: BuilderOptions) =>
  JSON.stringify({ ...a, spec: cleanSpec(a.spec, options) }) === JSON.stringify({ ...b, spec: cleanSpec(b.spec, options) });
