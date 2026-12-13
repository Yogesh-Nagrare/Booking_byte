import { describe, expect, it } from 'vitest';
import { getBookingBadge } from './booking-status';

const now = new Date('2030-06-01T12:00:00.000Z');
const future = '2030-06-02T12:00:00.000Z';
const past = '2030-05-31T12:00:00.000Z';

describe('getBookingBadge', () => {
  it('is confirmed for a confirmed booking on an upcoming event', () => {
    expect(getBookingBadge({ status: 'CONFIRMED', event: { startsAt: future } }, now)).toBe('confirmed');
  });
  it('is completed for a confirmed booking once the event has started', () => {
    expect(getBookingBadge({ status: 'CONFIRMED', event: { startsAt: past } }, now)).toBe('completed');
  });
  it('is cancelled whenever the booking is cancelled', () => {
    expect(getBookingBadge({ status: 'CANCELLED', event: { startsAt: future } }, now)).toBe('cancelled');
    expect(getBookingBadge({ status: 'CANCELLED', event: { startsAt: past } }, now)).toBe('cancelled');
  });
});