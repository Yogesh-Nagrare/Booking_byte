import type { Container } from '../../src/container';
import type { Role } from '../../src/modules/auth/user.repository';

/** Inserts a user directly (no bcrypt cost) and returns a valid token for them. */
export async function createUserWithToken(container: Container, role: Role, email: string) {
  const user = await container.prisma.user.create({
    data: { name: `${role} user`, email, passwordHash: 'not-a-real-hash', role },
  });
  return { user, token: container.tokens.sign({ sub: user.id, role }) };
}