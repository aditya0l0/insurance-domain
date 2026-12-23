import {
  compareDecimalStrings,
  formatCurrencyInr,
  formatPercentString,
  isValidDecimal,
  normalizeDecimalString,
} from '../decimal';
import { isValidHttpUrl, safeExternalUrl } from '../url';

describe('decimal utilities', () => {
  it('validates non-negative decimals with bounded integer and fraction digits', () => {
    expect(isValidDecimal('60000.00')).toBe(true);
    expect(isValidDecimal('0.00')).toBe(true);
    expect(isValidDecimal('0.00', { allowZero: false })).toBe(false);
    expect(isValidDecimal('0.01', { allowZero: false })).toBe(true);
    expect(isValidDecimal('-5.00')).toBe(false);
    expect(isValidDecimal('12.345')).toBe(false);
    expect(isValidDecimal('99.99', { maxIntegerDigits: 2 })).toBe(true);
    expect(isValidDecimal('100.00', { maxIntegerDigits: 2 })).toBe(false);
    expect(isValidDecimal('abc')).toBe(false);
  });

  it('normalizes decimal strings to exact scale-2 without IEEE-754 float coercion', () => {
    expect(normalizeDecimalString('15000')).toBe('15000.00');
    expect(normalizeDecimalString('25000.5')).toBe('25000.50');
    expect(normalizeDecimalString('0008.5')).toBe('8.50');
    expect(normalizeDecimalString('9999999999.99')).toBe('9999999999.99');
    expect(normalizeDecimalString('12.345')).toBeNull();
    expect(normalizeDecimalString('')).toBeNull();
  });

  it('compares decimal strings accurately across large magnitudes', () => {
    expect(compareDecimalStrings('74500.00', '60000.00')).toBe(1);
    expect(compareDecimalStrings('60000', '60000.00')).toBe(0);
    expect(compareDecimalStrings('59999.99', '60000.00')).toBe(-1);
    expect(compareDecimalStrings('9999999999.99', '9999999999.98')).toBe(1);
    expect(compareDecimalStrings('bad', '10.00')).toBeNull();
  });

  it('formats INR currency with Indian grouping and guards null/undefined', () => {
    expect(formatCurrencyInr('15000.00')).toBe('₹15,000.00');
    expect(formatCurrencyInr('100000')).toBe('₹1,00,000.00');
    expect(formatCurrencyInr('2500000.5')).toBe('₹25,00,000.50');
    expect(formatCurrencyInr('0.00')).toBe('₹0.00');
    expect(formatCurrencyInr(null)).toBe('—');
    expect(formatCurrencyInr(undefined)).toBe('—');
    expect(formatCurrencyInr('')).toBe('—');
  });

  it('formats percentage strings to exact 2 decimals and guards null', () => {
    expect(formatPercentString('8.5')).toBe('8.50%');
    expect(formatPercentString('5')).toBe('5.00%');
    expect(formatPercentString(null)).toBe('—');
  });
});

describe('url utilities', () => {
  it('accepts valid http/https URLs and blocks javascript/data schemes', () => {
    expect(isValidHttpUrl('https://www.reallifecreators.in')).toBe(true);
    expect(isValidHttpUrl('http://example.com/plans?type=RD')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(safeExternalUrl('https://www.reallifecreators.in')).toBe(
      'https://www.reallifecreators.in'
    );
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull();
  });
});
