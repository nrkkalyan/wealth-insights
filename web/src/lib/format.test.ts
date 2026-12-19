import { beforeAll, describe, expect, it } from 'vitest';
import { configureFormats, formatValue, isNumericFormat } from './format';

describe('formatValue', () => {
  beforeAll(() => configureFormats('en-US', 'USD'));

  it('shows a dash for missing values', () => {
    expect(formatValue(null, 'currency')).toBe('—');
    expect(formatValue(undefined)).toBe('—');
    expect(formatValue('', 'number')).toBe('—');
  });

  it('formats currency in full and compact', () => {
    expect(formatValue(1234567.89, 'currency')).toBe('$1,234,568');
    expect(formatValue(12_400_000, 'currency', true)).toBe('$12.4M');
  });

  it('puts a sign on signed values, with a real minus', () => {
    expect(formatValue(1500, 'signedCurrency')).toBe('+$1,500');
    expect(formatValue(-1500, 'signedCurrency')).toBe('−$1,500');
    expect(formatValue(0, 'signedCurrency')).toBe('$0');
    expect(formatValue(2.345, 'signedPercent')).toBe('+2.35%');
    expect(formatValue(-0.5, 'signedPercent')).toBe('−0.5%');
  });

  it('formats percentages and numbers', () => {
    expect(formatValue(12.5, 'percent')).toBe('12.5%');
    expect(formatValue(1234, 'number')).toBe('1,234');
    expect(formatValue(3.14159, 'number')).toBe('3.14');
  });

  it('leaves text and non-numbers as they are', () => {
    expect(formatValue('HNW', 'currency')).toBe('HNW');
    expect(formatValue(42)).toBe('42');
  });
});

describe('isNumericFormat', () => {
  it('knows which formats are numbers', () => {
    expect(['currency', 'signedCurrency', 'number', 'percent', 'signedPercent'].every((f) => isNumericFormat(f as never))).toBe(
      true,
    );
    expect(isNumericFormat('text')).toBe(false);
    expect(isNumericFormat('date')).toBe(false);
    expect(isNumericFormat(undefined)).toBe(false);
  });
});
