import { describe, it, expect } from 'vitest';
import { getAvailability, isLowOnSeats } from './availability';

const now = new Date('2030-06-01T12:00:00.000Z');
const future = '2030-06-02T12:00:00.000Z';

describe('getAvailability', () => {
  it('is available for a future event with seats', () => {
    expect(getAvailability({ startsAt: future, seatsAvailable: 5 }, now)).toBe('available');
  });
  it('is sold out when no seats are left', () => {
    expect(getAvailability({ startsAt: future, seatsAvailable: 0 }, now)).toBe('sold_out');
  });
  it('is started once the start time has passed', () => {
    expect(getAvailability({ startsAt: '2030-06-01T11:00:00.000Z', seatsAvailable: 5 }, now)).toBe('started');
  });
  it('is started when the event begins exactly now', () => {
    expect(getAvailability({ startsAt: now.toISOString(), seatsAvailable: 5 }, now)).toBe('started');
  });
  it('reports started before sold out, like the API does', () => {
    expect(getAvailability({ startsAt: '2030-06-01T11:00:00.000Z', seatsAvailable: 0 }, now)).toBe('started');
  });
});

describe('isLowOnSeats', () => {
  it('uses 10% of capacity as the threshold for big venues', () => {
    expect(isLowOnSeats({ capacity: 200, seatsAvailable: 20 })).toBe(true);
    expect(isLowOnSeats({ capacity: 200, seatsAvailable: 21 })).toBe(false);
  });
  it('never uses fewer than 5 seats as the threshold', () => {
    expect(isLowOnSeats({ capacity: 20, seatsAvailable: 5 })).toBe(true);
    expect(isLowOnSeats({ capacity: 20, seatsAvailable: 6 })).toBe(false);
  });
  it('is not "low" when sold out', () => {
    expect(isLowOnSeats({ capacity: 100, seatsAvailable: 0 })).toBe(false);
  });
});