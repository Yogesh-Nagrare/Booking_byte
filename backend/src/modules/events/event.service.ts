import type { Clock } from '../../common/clock';
import { NotFoundError, ValidationError } from '../../common/errors';
import type { EventPatch, EventRecord, EventRepository, NewEvent } from './event.repository';

export type CreateEventInput = Omit<NewEvent, 'seatsAvailable'>;

const normalizeCode = (code: string): string => code.trim().toUpperCase();

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

    async create(input: CreateEventInput): Promise<EventRecord> {
    this.assertStartsInFuture(input.startsAt);
    return this.events.create({
      ...input,
      code: normalizeCode(input.code),
      address: input.address ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      seatsAvailable: input.capacity, // a new event starts with every seat available
    });
  }

  async getById(id: string): Promise<EventRecord> {
    const event = await this.events.findById(id);
    if (!event) throw this.notFound();
    return event;
  }

  async update(id: string, patch: EventPatch): Promise<EventRecord> {
    if (patch.startsAt) this.assertStartsInFuture(patch.startsAt);
    const next = patch.code === undefined ? patch : { ...patch, code: normalizeCode(patch.code) };
    const updated = await this.events.update(id, next);
    if (!updated) throw this.notFound();
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.events.delete(id))) throw this.notFound();
  }

    async addSeats(id: string, seats: number): Promise<EventRecord> {
    if (!Number.isInteger(seats) || seats < 1) {
      throw new ValidationError('INVALID_SEAT_COUNT', 'Seats must be a whole number of at least 1');
    }
    const updated = await this.events.addSeats(id, seats);
    if (!updated) throw this.notFound();
    return updated;
    }
  private assertStartsInFuture(startsAt: Date): void {
    if (startsAt.getTime() <= this.clock.now().getTime()) {
      throw new ValidationError('EVENT_IN_PAST', 'Event must start in the future');
    }
  }

  private notFound(): NotFoundError {
    return new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
  }
}