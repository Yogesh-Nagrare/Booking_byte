import { ConflictError } from '../../common/errors';
import { randomBytes } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { isUniqueViolation } from '../../common/prisma-errors';
import type {
  BookTicketsCommand,
  BookTicketsOutcome,
  BookingRecord,
  BookingRepository,
  BookingWithEvent, CancelBookingCommand, CancelBookingOutcome, PageRequest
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

    async cancel(cmd: CancelBookingCommand): Promise<CancelBookingOutcome> {
    return this.prisma.$transaction(
      async (tx): Promise<CancelBookingOutcome> => {
        // One guarded update decides the winner. A parallel cancel waits on the row lock,
        // then re-checks "status = CONFIRMED" and matches nothing, so seats return only once.
        const { count } = await tx.booking.updateMany({
          where: {
            id: cmd.bookingId,
            userId: cmd.userId,
            status: 'CONFIRMED',
            checkedInAt: null,
            event: { startsAt: { gt: cmd.now } },
          },
          data: { status: 'CANCELLED', cancelledAt: cmd.now },
        });
        if (count === 0) return this.explainCancelFailure(tx, cmd);

        const booking = await tx.booking.findUniqueOrThrow({ where: { id: cmd.bookingId } });
        await tx.event.update({
          where: { id: booking.eventId },
          data: { seatsAvailable: { increment: booking.tickets } },
        });
        return { status: 'cancelled', booking };
      },
      { maxWait: 15_000, timeout: 20_000 },
    );
  }

  async findByUser(userId: string, { page, pageSize }: PageRequest): Promise<{ items: BookingWithEvent[]; total: number }> {
    const where = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        include: {
          event: { select: { id: true, code: true, name: true, venue: true, category: true, startsAt: true } },
        },
        orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { items, total };
  }

  /** Only called after the guarded update matched nothing: works out why, for a clear error. */
  private async explainCancelFailure(tx: Prisma.TransactionClient, cmd: CancelBookingCommand): Promise<CancelBookingOutcome> {
    const booking = await tx.booking.findUnique({ where: { id: cmd.bookingId } });
    if (!booking) return { status: 'not_found' };
    if (booking.userId !== cmd.userId) return { status: 'not_owner' };
    if (booking.status === 'CANCELLED') return { status: 'already_cancelled' };
    if (booking.checkedInAt) throw new ConflictError('ALREADY_CHECKED_IN', 'This ticket has already been used.');
    return { status: 'event_started' };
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