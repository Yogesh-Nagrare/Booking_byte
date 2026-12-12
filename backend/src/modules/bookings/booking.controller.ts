import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors';
import type { BookingRecord } from './booking.repository';
import { bookTicketsSchema, idempotencyKeySchema, listMyBookingsSchema  } from './booking.schemas';
import type { BookingService } from './booking.service';

/** Public shape of a booking: hides the internal idempotency key. */
export function toBookingResponse<T extends BookingRecord>(booking: T): Omit<T, 'idempotencyKey'> {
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

    listMine = async (req: Request, res: Response): Promise<void> => {
    const query = listMyBookingsSchema.parse(req.query);
    const page = await this.bookings.listForUser(this.userId(req), query);
    res.json({ ...page, items: page.items.map(toBookingResponse) });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const booking = await this.bookings.cancel(this.userId(req), String(req.params.id));
    res.json(toBookingResponse(booking));
  };

  private userId(req: Request): string {
    if (!req.auth) throw new UnauthorizedError('MISSING_TOKEN', 'Authentication required');
    return req.auth.userId;
  }
}