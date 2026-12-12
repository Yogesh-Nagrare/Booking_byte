import { ConflictError, UnauthorizedError } from '../../common/errors';
import { normalizeEmail } from './email';
import type { PasswordHasher } from './password-hasher';
import type { TokenService } from './token.service';
import type { Role, User, UserRepository } from './user.repository';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface AuthResult {
  user: PublicUser;
  token: string;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /** Public registration always creates a USER; admins are seeded. */
  async register(input: { name: string; email: string; password: string }): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    if (await this.users.findByEmail(email)) {
      throw new ConflictError('EMAIL_TAKEN', 'Email is already registered');
    }
    const user = await this.users.create({
      name: input.name.trim(),
      email,
      passwordHash: await this.hasher.hash(input.password),
      role: 'USER',
    });
    return this.toResult(user);
  }

  async login(input: { email: string; password: string }): Promise<AuthResult> {
    const user = await this.users.findByEmail(normalizeEmail(input.email));
    // Same error for unknown email and wrong password: no account enumeration.
    if (!user || !(await this.hasher.verify(input.password, user.passwordHash))) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
    }
    return this.toResult(user);
  }

  private toResult(user: User): AuthResult {
    return {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token: this.tokens.sign({ sub: user.id, role: user.role }),
    };
  }
}