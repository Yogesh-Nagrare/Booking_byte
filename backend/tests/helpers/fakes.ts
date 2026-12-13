import type { Clock } from '../../src/common/clock';
import type { EventPatch, EventRecord, EventRepository, NewEvent } from '../../src/modules/events/event.repository';
import { ConflictError, UnauthorizedError } from '../../src/common/errors';
import type { NewUser, Role, User, UserRepository } from '../../src/modules/auth/user.repository';
import type { PasswordHasher } from '../../src/modules/auth/password-hasher';
import type { TokenPayload, TokenService } from '../../src/modules/auth/token.service';
import type {EventQueryRepository,EventSearchCriteria,EventSearchResult,} from '../../src/modules/events/event-query.repository';
import type {BookTicketsCommand,BookTicketsOutcome,BookingRecord,BookingRepository,BookingWithEvent,CancelBookingCommand,CancelBookingOutcome,PageRequest,} from '../../src/modules/bookings/booking.repository';


export class InMemoryUserRepository implements UserRepository {
  users: User[] = [];

  async findByEmail(email: string): Promise<User | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async create(data: NewUser): Promise<User> {
    if (this.users.some((u) => u.email === data.email)) {
      throw new ConflictError('EMAIL_TAKEN', 'Email is already registered');
    }
    const user: User = { id: `user-${this.users.length + 1}`, createdAt: new Date(), ...data };
    this.users.push(user);
    return user;
  }
}

export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }
  async verify(plain: string, hash: string): Promise<boolean> {
    return hash === `hashed:${plain}`;
  }
}

export class FakeTokenService implements TokenService {
  sign(payload: TokenPayload): string {
    return `token:${payload.sub}:${payload.role}`;
  }
  verify(token: string): TokenPayload {
    const [prefix, sub, role] = token.split(':');
    if (prefix !== 'token' || !sub || !role) {
      throw new UnauthorizedError('INVALID_TOKEN', 'Invalid or expired token');
    }
    return { sub, role: role as Role };
  }
}

export class FixedClock implements Clock {
  constructor(private readonly current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
}

export class InMemoryEventRepository implements EventRepository {
  events: EventRecord[] = [];
  private seq = 0;

  async findById(id: string): Promise<EventRecord | null> {
    return this.events.find((e) => e.id === id) ?? null;
  }

    async create(data: NewEvent): Promise<EventRecord> {
    this.assertCodeFree(data.code);
    const now = new Date();
    const event: EventRecord = {
      ...data,
      address: data.address ?? null,
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      id: `event-${++this.seq}`,
      createdAt: now,
      updatedAt: now,
    };
    this.events.push(event);
    return event;
  }

  async update(id: string, patch: EventPatch): Promise<EventRecord | null> {
    const event = this.events.find((e) => e.id === id);
    if (!event) return null;
    if (patch.code !== undefined) this.assertCodeFree(patch.code, id);
    Object.assign(event, patch, { updatedAt: new Date() });
    return event;
  }

  async delete(id: string): Promise<boolean> {
    const index = this.events.findIndex((e) => e.id === id);
    if (index < 0) return false;
    this.events.splice(index, 1);
    return true;
  }

    async addSeats(id: string, seats: number): Promise<EventRecord | null> {
    const event = this.events.find((e) => e.id === id);
    if (!event) return null;
    event.capacity += seats;
    event.seatsAvailable += seats;
    return event;
  }

  private assertCodeFree(code: string, exceptId?: string): void {
    if (this.events.some((e) => e.code === code && e.id !== exceptId)) {
      throw new ConflictError('EVENT_CODE_TAKEN', 'An event with this code already exists');
    }
  }
}

/** Records the criteria it receives. Filtering semantics are covered by the integration tests. */
export class InMemoryEventQueryRepository implements EventQueryRepository {
  lastCriteria?: EventSearchCriteria;
  result: EventSearchResult = { items: [], total: 0 };

  async search(criteria: EventSearchCriteria): Promise<EventSearchResult> {
    this.lastCriteria = criteria;
    return this.result;
  }
}

/** Emulates the database's atomic reservation using the shared in-memory event store. */
export class InMemoryBookingRepository implements BookingRepository {
  bookings: BookingRecord[] = [];

  constructor(private readonly events: InMemoryEventRepository) {}

  async findByIdempotencyKey(userId: string, key: string): Promise<BookingRecord | null> {
    return this.bookings.find((b) => b.userId === userId && b.idempotencyKey === key) ?? null;
  }

  async create(cmd: BookTicketsCommand): Promise<BookTicketsOutcome> {
    if (cmd.idempotencyKey) {
      const duplicate = await this.findByIdempotencyKey(cmd.userId, cmd.idempotencyKey);
      if (duplicate) return { status: 'duplicate_key', booking: duplicate };
    }
    const event = this.events.events.find((e) => e.id === cmd.eventId);
    if (!event) return { status: 'event_not_found' };
    if (event.startsAt.getTime() <= cmd.now.getTime()) return { status: 'event_started' };
    if (event.seatsAvailable < cmd.tickets) {
      return { status: 'insufficient_seats', seatsAvailable: event.seatsAvailable };
    }

    event.seatsAvailable -= cmd.tickets;
    const booking: BookingRecord = {
      id: `booking-${this.bookings.length + 1}`,
      reference: `BK-FAKE-${this.bookings.length + 1}`,
      userId: cmd.userId,
      eventId: cmd.eventId,
      tickets: cmd.tickets,
      unitPricePaise: event.pricePaise,
      totalPricePaise: event.pricePaise * cmd.tickets,
      status: 'CONFIRMED',
      bookedAt: cmd.now,
      cancelledAt: null,
      idempotencyKey: cmd.idempotencyKey ?? null,
    };
    this.bookings.push(booking);
    return { status: 'booked', booking };
  }
    async cancel(cmd: CancelBookingCommand): Promise<CancelBookingOutcome> {
    const booking = this.bookings.find((b) => b.id === cmd.bookingId);
    if (!booking) return { status: 'not_found' };
    if (booking.userId !== cmd.userId) return { status: 'not_owner' };
    if (booking.status === 'CANCELLED') return { status: 'already_cancelled' };
    const event = this.events.events.find((e) => e.id === booking.eventId)!;
    if (event.startsAt.getTime() <= cmd.now.getTime()) return { status: 'event_started' };

    booking.status = 'CANCELLED';
    booking.cancelledAt = cmd.now;
    event.seatsAvailable += booking.tickets;
    return { status: 'cancelled', booking };
  }

  async findByUser(userId: string, { page, pageSize }: PageRequest): Promise<{ items: BookingWithEvent[]; total: number }> {
    const mine = this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());
    const items = mine.slice((page - 1) * pageSize, page * pageSize).map((b) => {
      const e = this.events.events.find((ev) => ev.id === b.eventId)!;
      return { ...b, event: { id: e.id, code: e.code, name: e.name, venue: e.venue, category: e.category, startsAt: e.startsAt } };
    });
    return { items, total: mine.length };
  }
}