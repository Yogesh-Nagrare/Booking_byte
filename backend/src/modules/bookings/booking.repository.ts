export type BookingStatus = 'CONFIRMED' | 'CANCELLED';
import type { EventCategory } from '../events/event.repository';

export interface BookingRecord {
  id: string;
  reference: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  idempotencyKey: string | null;
}

export interface BookTicketsCommand {
  userId: string;
  eventId: string;
  tickets: number;
  idempotencyKey?: string;
  /** The current time, supplied by the service's Clock. */
  now: Date;
}

export type BookTicketsOutcome =
  | { status: 'booked'; booking: BookingRecord }
  | { status: 'event_not_found' }
  | { status: 'event_started' }
  | { status: 'insufficient_seats'; seatsAvailable: number }
  /** Another request with the same idempotency key won the race. */
  | { status: 'duplicate_key'; booking: BookingRecord };

export interface BookingRepository {
  /**
   * Must reserve the seats and store the booking atomically:
   * never one without the other, and never more seats than are available.
   */
  create(command: BookTicketsCommand): Promise<BookTicketsOutcome>;
  findByIdempotencyKey(userId: string, key: string): Promise<BookingRecord | null>;
    /** Must flip the status and return the seats atomically: both happen or neither, and only once. */
  cancel(command: CancelBookingCommand): Promise<CancelBookingOutcome>;
  /** The user's bookings, newest first, each with an event summary. */
  findByUser(userId: string, page: PageRequest): Promise<{ items: BookingWithEvent[]; total: number }>;
}

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
}

export interface BookingWithEvent extends BookingRecord {
  event: BookingEventSummary;
}

export interface PageRequest {
  page: number;
  pageSize: number;
}

export interface CancelBookingCommand {
  bookingId: string;
  userId: string;
  /** The current time, supplied by the service's Clock. */
  now: Date;
}

export type CancelBookingOutcome =
  | { status: 'cancelled'; booking: BookingRecord }
  | { status: 'not_found' }
  | { status: 'not_owner' }
  | { status: 'already_cancelled' }
  | { status: 'event_started' };