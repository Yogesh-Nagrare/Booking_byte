import { randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { isUniqueViolation } from '../../common/prisma-errors';
import type {
  BookTicketsCommand,
  BookTicketsOutcome,
  BookingRecord,
  BookingRepository,
} from './booking.repository';

const newReference = (): string => `BK-${randomBytes(5).toString('hex').toUpperCase()}`;

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByIdempotencyKey(userId: string, key: string): Promise<BookingRecord | null> {
    return this.prisma.booking.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey: key } },
    });
  }

  async create(cmd: BookTicketsCommand): Promise<BookTicketsOutcome> {
    try {
      // Generous limits: concurrent bookings for one event queue on its row lock.
      return await this.prisma.$transaction((tx) => this.reserveAndRecord(tx, cmd), {
        maxWait: 15_000,
        timeout: 20_000,
      });
    } catch (err) {
      // A concurrent request with the same key committed first. Our transaction rolled back,
      // including its seat decrement, so we simply return the winner's booking.
      if (cmd.idempotencyKey && isUniqueViolation(err)) {
        const existing = await this.findByIdempotencyKey(cmd.userId, cmd.idempotencyKey);
        if (existing) return { status: 'duplicate_key', booking: existing };
      }
      throw err;
    }
  }

  private async reserveAndRecord(tx: Prisma.TransactionClient, cmd: BookTicketsCommand): Promise<BookTicketsOutcome> {
    // One atomic statement: check seats and start time, take the seats, read the price.
    // The row lock makes concurrent bookings for the same event run one after another.
    const reserved = await tx.$queryRaw<{ price_paise: number }[]>`
      UPDATE events
      SET seats_available = seats_available - ${cmd.tickets}, updated_at = NOW()
      WHERE id = ${cmd.eventId}
        AND seats_available >= ${cmd.tickets}
        AND starts_at > ${cmd.now}
      RETURNING price_paise`;

    if (reserved.length === 0) return this.explainFailure(tx, cmd);

    const unitPricePaise = reserved[0].price_paise;
    const booking = await tx.booking.create({
      data: {
        reference: newReference(),
        userId: cmd.userId,
        eventId: cmd.eventId,
        tickets: cmd.tickets,
        unitPricePaise,
        totalPricePaise: unitPricePaise * cmd.tickets,
        bookedAt: cmd.now,
        idempotencyKey: cmd.idempotencyKey,
      },
    });
    return { status: 'booked', booking };
  }

  /** Only called after the guarded UPDATE matched nothing: works out why, for a clear error. */
  private async explainFailure(tx: Prisma.TransactionClient, cmd: BookTicketsCommand): Promise<BookTicketsOutcome> {
    const event = await tx.event.findUnique({
      where: { id: cmd.eventId },
      select: { startsAt: true, seatsAvailable: true },
    });
    if (!event) return { status: 'event_not_found' };
    if (event.startsAt.getTime() <= cmd.now.getTime()) return { status: 'event_started' };
    return { status: 'insufficient_seats', seatsAvailable: event.seatsAvailable };
  }
}