import type { PrismaClient } from '@prisma/client';
import { ConflictError } from '../../common/errors';
import { isForeignKeyViolation, isRecordNotFound, isUniqueViolation } from '../../common/prisma-errors';
import type { EventPatch, EventRecord, EventRepository, NewEvent } from './event.repository';

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async create(data: NewEvent): Promise<EventRecord> {
    try {
      return await this.prisma.event.create({ data });
    } catch (err) {
      throw this.mapCodeConflict(err);
    }
  }

  async update(id: string, patch: EventPatch): Promise<EventRecord | null> {
    try {
      return await this.prisma.event.update({ where: { id }, data: patch });
    } catch (err) {
      if (isRecordNotFound(err)) return null;
      throw this.mapCodeConflict(err);
    }
  }

  /** Increments happen in SQL (SET x = x + n), so concurrent bookings are never lost. */
  async addSeats(id: string, seats: number): Promise<EventRecord | null> {
    try {
      return await this.prisma.event.update({
        where: { id },
        data: { capacity: { increment: seats }, seatsAvailable: { increment: seats } },
      });
    } catch (err) {
      if (isRecordNotFound(err)) return null;
      throw err;
    }
  }

    async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.event.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isRecordNotFound(err)) return false;
      if (isForeignKeyViolation(err)) {
        throw new ConflictError('EVENT_HAS_BOOKINGS', 'Event has bookings and cannot be deleted');
      }
      throw err;
    }
  }

  /** The unique index is the real guard against concurrent duplicate codes. */
  private mapCodeConflict(err: unknown): unknown {
    return isUniqueViolation(err)
      ? new ConflictError('EVENT_CODE_TAKEN', 'An event with this code already exists')
      : err;
  }
}