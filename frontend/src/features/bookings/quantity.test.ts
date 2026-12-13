import { describe, expect, it } from 'vitest';
import { bookingTotal, clampQuantity, maxTickets } from './quantity';

describe('maxTickets', () => {
  it('is limited by the seats left', () => expect(maxTickets(7)).toBe(7));
  it('is limited to 100 per booking', () => expect(maxTickets(500)).toBe(100));
  it('is zero when sold out', () => expect(maxTickets(0)).toBe(0));
  it('never goes negative', () => expect(maxTickets(-3)).toBe(0));
});

describe('clampQuantity', () => {
  it('keeps a valid quantity', () => expect(clampQuantity(3, 5)).toBe(3));
  it('lowers a quantity above the maximum', () => expect(clampQuantity(9, 5)).toBe(5));
  it('never goes below one', () => expect(clampQuantity(0, 5)).toBe(1));
  it('stays at one when nothing is available', () => expect(clampQuantity(4, 0)).toBe(1));
});

describe('bookingTotal', () => {
  it('multiplies the unit price by the quantity', () => expect(bookingTotal(49900, 3)).toBe(149700));
});