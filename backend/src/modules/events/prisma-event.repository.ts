import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError } from '../../common/errors';
import type { EventPatch, EventRecord, EventRepository, NewEvent } from './event.repository';

const isCode = (err: unknown, code: string): boolean =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;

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
      if (isCode(err, 'P2025')) return null; // record not found
      throw this.mapCodeConflict(err);
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.event.delete({ where: { id } });
      return true;
    } catch (err) {
      if (isCode(err, 'P2025')) return false;
      throw err;
    }
  }

  /** The unique index is the real guard against concurrent duplicate codes. */
  private mapCodeConflict(err: unknown): unknown {
    return isCode(err, 'P2002')
      ? new ConflictError('EVENT_CODE_TAKEN', 'An event with this code already exists')
      : err;
  }
}