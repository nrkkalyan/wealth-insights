import type { ValueFormat } from '../widgets/types';

const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const fullCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Formats a value for display. `compact` shortens large currency amounts (e.g. $12.4M). */
export function formatValue(value: unknown, format: ValueFormat = 'text', compact = false): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value !== 'number') return String(value);
  switch (format) {
    case 'currency':
      return compact ? compactCurrency.format(value) : fullCurrency.format(value);
    case 'signedCurrency': {
      const s = compact ? compactCurrency.format(Math.abs(value)) : fullCurrency.format(Math.abs(value));
      return `${value > 0 ? '+' : value < 0 ? '−' : ''}${s}`;
    }
    case 'percent':
      return `${decimal.format(value)}%`;
    case 'signedPercent':
      return `${value > 0 ? '+' : value < 0 ? '−' : ''}${decimal.format(Math.abs(value))}%`;
    case 'number':
      return Number.isInteger(value) ? integer.format(value) : decimal.format(value);
    default:
      return String(value);
  }
}

export const isNumericFormat = (f?: ValueFormat) =>
  f === 'currency' || f === 'signedCurrency' || f === 'number' || f === 'percent' || f === 'signedPercent';
