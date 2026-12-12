import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService } from '../../src/modules/auth/auth.service';
import { FakePasswordHasher, FakeTokenService, InMemoryUserRepository } from '../helpers/fakes';

const input = { name: 'Asha Rao', email: 'asha@example.com', password: 'Str0ngPassw0rd!' };

describe('AuthService', () => {
  let users: InMemoryUserRepository;
  let service: AuthService;

  beforeEach(() => {
    users = new InMemoryUserRepository();
    service = new AuthService(users, new FakePasswordHasher(), new FakeTokenService());
  });

  describe('register', () => {
    it('returns a public user and a token with role USER', async () => {
      const result = await service.register(input);
      expect(result.user).toEqual({ id: 'user-1', name: 'Asha Rao', email: 'asha@example.com', role: 'USER' });
      expect(result.token).toBe('token:user-1:USER');
    });

    it('stores a hash, never the plain password', async () => {
      await service.register(input);
      expect(users.users[0].passwordHash).toBe(`hashed:${input.password}`);
    });

    it('normalizes the email', async () => {
      const result = await service.register({ ...input, email: '  Asha@Example.COM ' });
      expect(result.user.email).toBe('asha@example.com');
    });

    it('rejects a duplicate email, ignoring case', async () => {
      await service.register(input);
      await expect(service.register({ ...input, email: 'ASHA@example.com' })).rejects.toMatchObject({
        status: 409,
        code: 'EMAIL_TAKEN',
      });
    });

    it('never lets a client choose the ADMIN role', async () => {
      const sneaky = { ...input, role: 'ADMIN' } as unknown as typeof input;
      const result = await service.register(sneaky);
      expect(result.user.role).toBe('USER');
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await service.register(input);
    });

    it('returns a token for valid credentials', async () => {
      const result = await service.login({ email: 'ASHA@example.com', password: input.password });
      expect(result.token).toBe(`token:${result.user.id}:USER`);
    });

    it('rejects a wrong password', async () => {
      await expect(service.login({ email: input.email, password: 'wrong-password' })).rejects.toMatchObject({
        status: 401,
        code: 'INVALID_CREDENTIALS',
      });
    });

    it('gives the same error for an unknown email', async () => {
      await expect(service.login({ email: 'nobody@example.com', password: 'whatever1' })).rejects.toMatchObject({
        status: 401,
        code: 'INVALID_CREDENTIALS',
      });
    });
  });
});