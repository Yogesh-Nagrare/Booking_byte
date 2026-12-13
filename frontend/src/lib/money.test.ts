import { describe, it, expect } from 'vitest';
import { formatPaise, rupeesToPaise } from './money';

describe('formatPaise', () => {
  it('formats whole rupees without decimals', () => {
    expect(formatPaise(49900)).toBe('₹499');
  });
  it('keeps paise when present', () => {
    expect(formatPaise(49950)).toBe('₹499.50');
  });
  it('formats zero', () => {
    expect(formatPaise(0)).toBe('₹0');
  });
  it('uses Indian digit grouping', () => {
    expect(formatPaise(10_000_000)).toBe('₹1,00,000');
  });
});

describe('rupeesToPaise', () => {
  it('converts rupees to paise', () => {
    expect(rupeesToPaise(499.5)).toBe(49950);
  });
  it('avoids floating point drift', () => {
    expect(rupeesToPaise(0.29)).toBe(29);
    expect(rupeesToPaise(1.1)).toBe(110);
  });
});