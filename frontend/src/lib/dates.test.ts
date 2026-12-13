import { describe, it, expect } from 'vitest';
import { formatEventDate, hasStarted } from './dates';

const now = new Date('2030-06-01T12:00:00.000Z');

describe('hasStarted', () => {
  it('is true for a past start', () => {
    expect(hasStarted('2030-06-01T11:59:59.000Z', now)).toBe(true);
  });
  it('is true when the event starts exactly now', () => {
    expect(hasStarted('2030-06-01T12:00:00.000Z', now)).toBe(true);
  });
  it('is false for a future start', () => {
    expect(hasStarted('2030-06-01T12:00:01.000Z', now)).toBe(false);
  });
});

describe('formatEventDate', () => {
  it('includes the year and month', () => {
    const text = formatEventDate('2030-06-01T12:00:00.000Z');
    expect(text).toContain('2030');
    expect(text).toContain('Jun');
  });
});