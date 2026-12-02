import { describe, expect, it } from 'vitest';
import { centsToEuros, eurosToCents, formatMoney } from './money';

describe('formatMoney', () => {
  it('formats like Eneba', () => {
    expect(formatMoney(1539)).toBe('€15.39');
    expect(formatMoney(0)).toBe('€0.00');
    expect(formatMoney(5)).toBe('€0.05');
    expect(formatMoney(123456)).toBe('€1,234.56');
    expect(formatMoney(123456789)).toBe('€1,234,567.89');
    expect(formatMoney(-250)).toBe('-€2.50');
  });
});

describe('eurosToCents', () => {
  it('parses dot and comma decimals', () => {
    expect(eurosToCents('12')).toBe(1200);
    expect(eurosToCents('12.5')).toBe(1250);
    expect(eurosToCents('12,99')).toBe(1299);
  });
  it('rejects junk', () => {
    expect(eurosToCents('')).toBeNull();
    expect(eurosToCents('abc')).toBeNull();
    expect(eurosToCents('1.234')).toBeNull();
  });
  it('round-trips through centsToEuros', () => {
    expect(centsToEuros(1200)).toBe('12');
    expect(centsToEuros(1250)).toBe('12.50');
  });
});
