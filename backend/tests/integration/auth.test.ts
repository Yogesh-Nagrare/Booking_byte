import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { buildContainer } from '../../src/container';
import { createApp } from '../../src/app';
import { resetDatabase } from '../helpers/db';

const container = buildContainer();
const app = createApp(container);
const valid = { name: 'Asha Rao', email: 'asha@example.com', password: 'Str0ngPassw0rd!' };

beforeEach(() => resetDatabase(container.prisma));
afterAll(() => container.prisma.$disconnect());

describe('POST /api/auth/register', () => {
  it('creates a USER and returns a verifiable token', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(container.tokens.verify(res.body.token)).toEqual({ sub: res.body.user.id, role: 'USER' });
  });

  it('stores a bcrypt hash, not the password', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const row = await container.prisma.user.findUniqueOrThrow({ where: { email: valid.email } });
    expect(row.passwordHash).not.toBe(valid.password);
    expect(row.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects a duplicate email with 409 EMAIL_TAKEN', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/register').send({ ...valid, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('lets exactly one of two concurrent registrations win', async () => {
    const results = await Promise.all([
      request(app).post('/api/auth/register').send(valid),
      request(app).post('/api/auth/register').send(valid),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('rejects invalid input with 400 and field details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(valid);
  });

  it('returns a token for valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('rejects a wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: valid.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects an unknown email with the same 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'whatever1' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});