import type { Clock } from '../../common/clock';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/errors';
import { DEFAULT_PAGE_SIZE, type Paged } from '../../common/pagination';
import type { BookingRecord, BookingRepository, BookingWithEvent } from './booking.repository';
import { MAX_TICKETS_PER_BOOKING } from './booking.rules';
export interface BookTicketsInput {
  userId: string;
  eventId: string;
  tickets: number;
  idempotencyKey?: string;
}

export interface BookTicketsResult {
  booking: BookingRecord;
  /** True when this was a repeat of an earlier request with the same idempotency key. */
  replayed: boolean;
}
export interface BookingView extends BookingWithEvent {
  /** True only for a confirmed booking whose event has not started. */
  canCancel: boolean;
}

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  async book(input: BookTicketsInput): Promise<BookTicketsResult> {
    this.assertValidTicketCount(input.tickets);

    if (input.idempotencyKey) {
      const existing = await this.bookings.findByIdempotencyKey(input.userId, input.idempotencyKey);
      if (existing) return this.replay(existing, input);
    }

    // Seat availability and start time are checked inside the repository's atomic reservation.
    const outcome = await this.bookings.create({ ...input, now: this.clock.now() });

    switch (outcome.status) {
      case 'booked':
        return { booking: outcome.booking, replayed: false };
      case 'duplicate_key':
        return this.replay(outcome.booking, input);
      case 'event_not_found':
        throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
      case 'event_started':
        throw new ConflictError('EVENT_ALREADY_STARTED', 'This event has already started');
      case 'insufficient_seats':
        if (outcome.seatsAvailable === 0) throw new ConflictError('SOLD_OUT', 'This event is sold out');
        throw new ConflictError('INSUFFICIENT_SEATS', `Only ${outcome.seatsAvailable} seat(s) left`, {
          seatsAvailable: outcome.seatsAvailable,
        });
    }
  }

    async cancel(userId: string, bookingId: string): Promise<BookingRecord> {
    const outcome = await this.bookings.cancel({ bookingId, userId, now: this.clock.now() });
    switch (outcome.status) {
      case 'cancelled':
        return outcome.booking;
      case 'not_found':
        throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
      case 'not_owner':
        throw new ForbiddenError('NOT_BOOKING_OWNER', 'You can only cancel your own bookings');
      case 'already_cancelled':
        throw new ConflictError('ALREADY_CANCELLED', 'This booking is already cancelled');
      case 'event_started':
        throw new ConflictError('CANCELLATION_CLOSED', 'The event has started, so this booking can no longer be cancelled');
    }
  }

  async listForUser(
    userId: string,
    input: { page?: number; pageSize?: number } = {},
  ): Promise<Paged<BookingView>> {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
    const now = this.clock.now().getTime();

    const { items, total } = await this.bookings.findByUser(userId, { page, pageSize });
    return {
      items: items.map((b) => ({
        ...b,
        canCancel: b.status === 'CONFIRMED' && b.event.startsAt.getTime() > now,
      })),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    };
  }
  private replay(existing: BookingRecord, input: BookTicketsInput): BookTicketsResult {
    if (existing.eventId !== input.eventId || existing.tickets !== input.tickets) {
      throw new ConflictError('IDEMPOTENCY_KEY_REUSED', 'This idempotency key was already used for a different request');
    }
    return { booking: existing, replayed: true };
  }

  private assertValidTicketCount(tickets: number): void {
    if (!Number.isInteger(tickets) || tickets < 1 || tickets > MAX_TICKETS_PER_BOOKING) {
      throw new ValidationError(
        'INVALID_TICKET_COUNT',
        `Tickets must be a whole number between 1 and ${MAX_TICKETS_PER_BOOKING}`,
      );
    }
  }
}