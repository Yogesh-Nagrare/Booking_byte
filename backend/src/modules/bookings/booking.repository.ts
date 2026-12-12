export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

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
}