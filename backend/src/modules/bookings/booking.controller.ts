import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors';
import type { BookingRecord } from './booking.repository';
import { bookTicketsSchema, idempotencyKeySchema } from './booking.schemas';
import type { BookingService } from './booking.service';

/** Public shape of a booking: hides the internal idempotency key. */
export function toBookingResponse(booking: BookingRecord) {
  const { idempotencyKey: _idempotencyKey, ...publicFields } = booking;
  return publicFields;
}

export class BookingController {
  constructor(private readonly bookings: BookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    const { tickets } = bookTicketsSchema.parse(req.body);
    const idempotencyKey = idempotencyKeySchema.parse(req.header('Idempotency-Key'));
    const { booking, replayed } = await this.bookings.book({
      userId: this.userId(req),
      eventId: String(req.params.id),
      tickets,
      idempotencyKey,
    });
    res.status(replayed ? 200 : 201).json(toBookingResponse(booking));
  };

  private userId(req: Request): string {
    if (!req.auth) throw new UnauthorizedError('MISSING_TOKEN', 'Authentication required');
    return req.auth.userId;
  }
}