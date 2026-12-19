import { describe, expect, it } from 'vitest';
import type { VisualOption, WidgetData } from './types';
import { fitsData, offeredVisuals, unsuitable, type WidgetTraits } from './visualRules';

const visual = (code: VisualOption['code'], dataKind: VisualOption['dataKind'], extra: Partial<VisualOption> = {}) => ({
  code,
  label: code,
  dataKind,
  partOfWhole: false,
  maxItems: null,
  needsStatusBands: false,
  ...extra,
});

const bar = visual('bar', 'category');
const donut = visual('donut', 'category', { partOfWhole: true, maxItems: 6 });
const gauge = visual('gauge', 'kpi', { needsStatusBands: true });
const kpi = visual('kpi', 'kpi');
const line = visual('line', 'series');

const categoryWidget: WidgetTraits = { dataKind: 'category', additive: true, formatPartOfWhole: true, bands: 0 };

const items = (...values: number[]): WidgetData => ({
  kind: 'category',
  format: 'number',
  items: values.map((value, i) => ({ label: `c${i}`, value })),
});

describe('unsuitable', () => {
  it('accepts a visual that draws the same kind of data', () => {
    expect(unsuitable(bar, categoryWidget)).toBeNull();
  });

  it('rejects a visual for another kind of data', () => {
    expect(unsuitable(line, categoryWidget)).toContain('series');
  });

  it('only offers part-of-whole visuals when the values add up', () => {
    expect(unsuitable(donut, categoryWidget)).toBeNull();
    expect(unsuitable(donut, { ...categoryWidget, additive: false })).toContain('parts of a whole');
    expect(unsuitable(donut, { ...categoryWidget, formatPartOfWhole: false })).toContain('parts of a whole');
  });

  it('needs at least two status bands for a scale', () => {
    const kpiWidget: WidgetTraits = { dataKind: 'kpi', additive: false, formatPartOfWhole: true, bands: 2 };
    expect(unsuitable(gauge, kpiWidget)).toBeNull();
    expect(unsuitable(gauge, { ...kpiWidget, bands: 1 })).toContain('status bands');
  });
});

describe('fitsData', () => {
  it('fits when there is no data yet or it is another kind', () => {
    expect(fitsData(donut, undefined)).toBe(true);
    expect(fitsData(line, items(1, 2))).toBe(true);
  });

  it('limits the number of categories', () => {
    expect(fitsData(donut, items(1, 2, 3, 4, 5, 6))).toBe(true);
    expect(fitsData(donut, items(1, 2, 3, 4, 5, 6, 7))).toBe(false);
    expect(fitsData(bar, items(1, 2, 3, 4, 5, 6, 7))).toBe(true);
  });

  it('needs positive parts for a part-of-whole visual', () => {
    expect(fitsData(donut, items(0, 0))).toBe(false);
    expect(fitsData(donut, items(3, -1))).toBe(false);
  });

  it('needs bands and a non-negative value for a gauge', () => {
    const band = { fromValue: null, status: 'good' as const, label: 'OK' };
    const k = (value: number, bands = [band, { ...band, fromValue: 5 }]): WidgetData => ({
      kind: 'kpi',
      format: 'number',
      value,
      bands,
    });
    expect(fitsData(gauge, k(3))).toBe(true);
    expect(fitsData(gauge, k(-3))).toBe(false);
    expect(fitsData(gauge, k(3, [band]))).toBe(false);
  });
});

describe('offeredVisuals', () => {
  it('keeps the display order, drops what does not fit, and always offers the own visual', () => {
    const options = [kpi, bar, donut, line];
    const offered = offeredVisuals(options, ['bar', 'donut'], 'bar', items(1, 2, 3, 4, 5, 6, 7, 8));
    expect(offered.map((v) => v.code)).toEqual(['bar']);
    expect(offeredVisuals(options, ['bar', 'donut'], 'donut', items(1, 2)).map((v) => v.code)).toEqual(['bar', 'donut']);
    expect(offeredVisuals(options, [], 'line', undefined).map((v) => v.code)).toEqual(['line']);
  });
});
