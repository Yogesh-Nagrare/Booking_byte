import { describe, it, expect, beforeEach } from 'vitest';
import { seedAdmin } from '../../src/modules/auth/admin-seeder';
import { FakePasswordHasher, InMemoryUserRepository } from '../helpers/fakes';

const admin = { name: 'Admin', email: ' Admin@Example.com ', password: 'Adm1nPassw0rd!' };

describe('seedAdmin', () => {
  let users: InMemoryUserRepository;

  beforeEach(() => {
    users = new InMemoryUserRepository();
  });

  it('creates an ADMIN with a hashed password and normalized email', async () => {
    const result = await seedAdmin(users, new FakePasswordHasher(), admin);
    expect(result).toBe('created');
    expect(users.users[0]).toMatchObject({
      email: 'admin@example.com',
      role: 'ADMIN',
      passwordHash: `hashed:${admin.password}`,
    });
  });

  it('is idempotent', async () => {
    await seedAdmin(users, new FakePasswordHasher(), admin);
    const result = await seedAdmin(users, new FakePasswordHasher(), admin);
    expect(result).toBe('exists');
    expect(users.users).toHaveLength(1);
  });
});