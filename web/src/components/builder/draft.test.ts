import { describe, expect, it } from 'vitest';
import type { BuilderOptions, WidgetSpec } from '../../api/builderApi';
import { changeSource, changeVisual, cleanSpec, missingChoice, newDraft, sameDraft } from './draft';

const visual = (code: string, dataKind: string) =>
  ({ code, label: code, dataKind, partOfWhole: false, maxItems: null, needsStatusBands: false }) as BuilderOptions['visuals'][number];

const options: BuilderOptions = {
  sources: [
    { code: 'customers', label: 'Customers', entity: 'Customer', synonyms: [], fields: [] },
    { code: 'holdings', label: 'Holdings', entity: 'Holdings', synonyms: [], fields: [] },
  ],
  aggregates: [
    { code: 'count', label: 'Count', needsField: false, additive: true },
    { code: 'sum', label: 'Sum', needsField: true, additive: true },
  ],
  visuals: [visual('kpi', 'kpi'), visual('bar', 'category'), visual('line', 'series'), visual('table', 'table')],
};

/** A spec with every part filled in, so each test can see what cleanSpec drops. */
const full: WidgetSpec = {
  source: 'holdings',
  visual: 'bar',
  aggregate: 'sum',
  measureField: 'market_value',
  groupField: 'sector',
  dateField: 'opened_date',
  filterField: 'segment',
  filterValue: 'HNW',
  tableColumns: ['ticker'],
  sortField: 'market_value',
  sortDesc: false,
  limit: 5,
};

describe('newDraft', () => {
  it('starts from the first source, visual and aggregate', () => {
    expect(newDraft(options)).toEqual({
      title: '',
      description: '',
      enabled: true,
      spec: { source: 'customers', visual: 'kpi', aggregate: 'count', sortDesc: true, tableColumns: [] },
    });
  });
});

describe('changeSource and changeVisual', () => {
  it('keeps the visual and aggregate when the source changes, and drops the fields', () => {
    expect(changeSource(full, 'customers')).toEqual({
      source: 'customers',
      visual: 'bar',
      aggregate: 'sum',
      sortDesc: true,
      tableColumns: [],
    });
  });

  it('resets the limit when the visual changes', () => {
    expect(changeVisual(full, 'line')).toEqual({ ...full, visual: 'line', limit: null });
  });
});

describe('cleanSpec', () => {
  it('keeps only what a KPI uses', () => {
    expect(cleanSpec({ ...full, visual: 'kpi' }, options)).toEqual({
      source: 'holdings',
      visual: 'kpi',
      filterField: 'segment',
      filterValue: 'HNW',
      aggregate: 'sum',
      measureField: 'market_value',
    });
  });

  it('keeps the grouping and limit for a category visual', () => {
    expect(cleanSpec(full, options)).toEqual({
      source: 'holdings',
      visual: 'bar',
      filterField: 'segment',
      filterValue: 'HNW',
      aggregate: 'sum',
      measureField: 'market_value',
      groupField: 'sector',
      limit: 5,
    });
  });

  it('keeps the date field for a series', () => {
    const spec = cleanSpec({ ...full, visual: 'line' }, options);
    expect(spec.dateField).toBe('opened_date');
    expect(spec.groupField).toBeUndefined();
  });

  it('keeps columns and sorting for a table, and no aggregate', () => {
    expect(cleanSpec({ ...full, visual: 'table' }, options)).toEqual({
      source: 'holdings',
      visual: 'table',
      filterField: 'segment',
      filterValue: 'HNW',
      tableColumns: ['ticker'],
      sortField: 'market_value',
      sortDesc: false,
      limit: 5,
    });
  });

  it('drops the measure field when the aggregate counts records', () => {
    expect(cleanSpec({ ...full, aggregate: 'count' }, options).measureField).toBeNull();
  });

  it('leaves out the filter when no filter field is picked', () => {
    expect(cleanSpec({ ...full, filterField: null }, options)).not.toHaveProperty('filterField');
  });
});

describe('missingChoice', () => {
  it('is null when the spec has what its visual needs', () => {
    for (const visual of ['kpi', 'bar', 'line', 'table'] as const) {
      expect(missingChoice(cleanSpec({ ...full, visual }, options), options)).toBeNull();
    }
  });

  it('names the choice still to make, as the API would', () => {
    expect(missingChoice({ ...full, groupField: null }, options)).toBe('Pick a grouping');
    expect(missingChoice({ ...full, visual: 'line', dateField: null }, options)).toBe('Pick a date');
    expect(missingChoice({ ...full, measureField: null }, options)).toBe('Pick an amount');
    expect(missingChoice({ ...full, visual: 'table', tableColumns: [] }, options)).toBe("Pick the table's columns");
    expect(missingChoice({ ...full, aggregate: 'count', measureField: null, visual: 'kpi' }, options)).toBeNull();
  });
});

describe('sameDraft', () => {
  it('ignores parts the visual does not use', () => {
    const a = { title: 'T', description: 'D', enabled: true, spec: { ...full, visual: 'kpi' as const } };
    const b = { ...a, spec: { ...a.spec, groupField: 'country', limit: 99 } };
    expect(sameDraft(a, b, options)).toBe(true);
    expect(sameDraft(a, { ...a, title: 'Other' }, options)).toBe(false);
  });
});
