import { ConflictError, UnauthorizedError } from '../../src/common/errors';
import type { NewUser, Role, User, UserRepository } from '../../src/modules/auth/user.repository';
import type { PasswordHasher } from '../../src/modules/auth/password-hasher';
import type { TokenPayload, TokenService } from '../../src/modules/auth/token.service';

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