import type { ValueFormat } from '../widgets/types';

interface Formatters {
  compactCurrency: Intl.NumberFormat;
  fullCurrency: Intl.NumberFormat;
  integer: Intl.NumberFormat;
  decimal: Intl.NumberFormat;
}

let formatters: Formatters | undefined;

/** Sets the locale and reporting currency, from the display.locale and display.currency settings. Call before rendering values. */
export function configureFormats(locale: string, currency: string) {
  formatters = {
    compactCurrency: new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 1,
    }),
    fullCurrency: new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }),
    integer: new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    decimal: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
  };
}

/** Formats a value for display. `compact` shortens large currency amounts (e.g. $12.4M). */
export function formatValue(value: unknown, format: ValueFormat = 'text', compact = false): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value !== 'number' || !formatters) return String(value);
  const { compactCurrency, fullCurrency, integer, decimal } = formatters;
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
