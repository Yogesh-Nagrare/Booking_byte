import type { BookingStatus, BookingWithEvent } from '../../api/types';
import { hasStarted } from '../../lib/dates';

export type BookingBadge = 'confirmed' | 'cancelled' | 'completed';

export function getBookingBadge(
  booking: { status: BookingStatus; event: Pick<BookingWithEvent['event'], 'startsAt'> },
  now: Date = new Date(),
): BookingBadge {
  if (booking.status === 'CANCELLED') return 'cancelled';
  return hasStarted(booking.event.startsAt, now) ? 'completed' : 'confirmed';
}