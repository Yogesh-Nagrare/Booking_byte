import type { Clock } from '../../src/common/clock';
import type { EventPatch, EventRecord, EventRepository, NewEvent } from '../../src/modules/events/event.repository';
import { ConflictError, UnauthorizedError } from '../../src/common/errors';
import type { NewUser, Role, User, UserRepository } from '../../src/modules/auth/user.repository';
import type { PasswordHasher } from '../../src/modules/auth/password-hasher';
import type { TokenPayload, TokenService } from '../../src/modules/auth/token.service';
import type {EventQueryRepository,EventSearchCriteria,EventSearchResult,} from '../../src/modules/events/event-query.repository';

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
    const event: EventRecord = { id: `event-${++this.seq}`, createdAt: now, updatedAt: now, ...data };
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