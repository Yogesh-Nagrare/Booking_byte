import type { EventItem } from '../../api/types';
import { hasStarted } from '../../lib/dates';

export type Availability = 'available' | 'sold_out' | 'started';

/** Single source of truth for whether an event can be booked. Mirrors the API's rule order. */
export function getAvailability(
  event: Pick<EventItem, 'startsAt' | 'seatsAvailable'>,
  now: Date = new Date(),
): Availability {
  if (hasStarted(event.startsAt, now)) return 'started';
  if (event.seatsAvailable <= 0) return 'sold_out';
  return 'available';
}

/** True when a few seats remain: at most 10% of capacity, never fewer than 5 seats. */
export function isLowOnSeats(event: Pick<EventItem, 'capacity' | 'seatsAvailable'>): boolean {
  const threshold = Math.max(5, Math.ceil(event.capacity * 0.1));
  return event.seatsAvailable > 0 && event.seatsAvailable <= threshold;
}