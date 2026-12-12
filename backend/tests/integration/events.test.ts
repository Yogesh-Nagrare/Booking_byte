import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { buildContainer } from '../../src/container';
import { createApp } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createUserWithToken } from '../helpers/auth';

const container = buildContainer();
const app = createApp(container);

const validEvent = {
  code: 'ANIME-D1',
  name: 'Anime Fest Day 1',
  venue: 'Nagpur Arena',
  category: 'FESTIVAL',
  startsAt: '2030-06-01T12:00:00.000Z',
  pricePaise: 49900,
  capacity: 200,
};

let adminToken: string;
let userToken: string;
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const createAsAdmin = (body: object = validEvent) =>
  request(app).post('/api/events').set(auth(adminToken)).send(body);

beforeEach(async () => {
  await resetDatabase(container.prisma);
  adminToken = (await createUserWithToken(container, 'ADMIN', 'admin@example.com')).token;
  userToken = (await createUserWithToken(container, 'USER', 'user@example.com')).token;
});
afterAll(() => container.prisma.$disconnect());

describe('POST /api/events', () => {
  it('requires authentication', async () => {
    const res = await request(app).post('/api/events').send(validEvent);
    expect(res.status).toBe(401);
  });

  it('is forbidden for non-admin users', async () => {
    const res = await request(app).post('/api/events').set(auth(userToken)).send(validEvent);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('creates an event with all seats available', async () => {
    const res = await createAsAdmin();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ code: 'ANIME-D1', capacity: 200, seatsAvailable: 200, pricePaise: 49900 });
    expect(await container.prisma.event.count()).toBe(1);
  });

  it('uppercases the code', async () => {
    const res = await createAsAdmin({ ...validEvent, code: 'anime-d1' });
    expect(res.body.code).toBe('ANIME-D1');
  });

  it('rejects a duplicate code with 409, ignoring case', async () => {
    await createAsAdmin();
    const res = await createAsAdmin({ ...validEvent, code: 'anime-d1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it('lets exactly one of two concurrent creates with the same code win', async () => {
    const results = await Promise.all([createAsAdmin(), createAsAdmin()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('rejects invalid input with 400 and field details', async () => {
    const res = await createAsAdmin({
      ...validEvent,
      pricePaise: -1,
      capacity: 0,
      category: 'MUSIC',
      startsAt: 'tomorrow',
    });
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['pricePaise', 'capacity', 'category', 'startsAt']));
  });

  it('rejects an event in the past', async () => {
    const res = await createAsAdmin({ ...validEvent, startsAt: '2020-01-01T00:00:00.000Z' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EVENT_IN_PAST');
  });
});

describe('GET /api/events/:id', () => {
  it('returns the event to any authenticated user', async () => {
    const { body: created } = await createAsAdmin();
    const res = await request(app).get(`/api/events/${created.id}`).set(auth(userToken));
    expect(res.status).toBe(200);
    expect(res.body.code).toBe('ANIME-D1');
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/events/does-not-exist').set(auth(userToken));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });
});

describe('PUT /api/events/:id', () => {
  it('updates fields for an admin and leaves seats alone', async () => {
    const { body: created } = await createAsAdmin();
    const res = await request(app)
      .put(`/api/events/${created.id}`)
      .set(auth(adminToken))
      .send({ name: 'Anime Fest Day 1 (Updated)', pricePaise: 59900 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Anime Fest Day 1 (Updated)', pricePaise: 59900, seatsAvailable: 200 });
  });

  it('is forbidden for non-admin users', async () => {
    const { body: created } = await createAsAdmin();
    const res = await request(app).put(`/api/events/${created.id}`).set(auth(userToken)).send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it('rejects seat fields and empty updates with 400', async () => {
    const { body: created } = await createAsAdmin();
    const put = (body: object) => request(app).put(`/api/events/${created.id}`).set(auth(adminToken)).send(body);
    expect((await put({ capacity: 500 })).status).toBe(400);
    expect((await put({ seatsAvailable: 5 })).status).toBe(400);
    expect((await put({})).status).toBe(400);
  });

  it('rejects renaming to a code used by another event', async () => {
    await createAsAdmin();
    const { body: other } = await createAsAdmin({ ...validEvent, code: 'OTHER-1' });
    const res = await request(app).put(`/api/events/${other.id}`).set(auth(adminToken)).send({ code: 'anime-d1' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

    it('returns 404 for an unknown id', async () => {
    const res = await request(app)
      .put('/api/events/does-not-exist')
      .set(auth(adminToken))
      .send({ name: 'Valid Name' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes the event for an admin', async () => {
    const { body: created } = await createAsAdmin();
    const res = await request(app).delete(`/api/events/${created.id}`).set(auth(adminToken));
    expect(res.status).toBe(204);
    const after = await request(app).get(`/api/events/${created.id}`).set(auth(adminToken));
    expect(after.status).toBe(404);
  });

  it('is forbidden for non-admin users', async () => {
    const { body: created } = await createAsAdmin();
    const res = await request(app).delete(`/api/events/${created.id}`).set(auth(userToken));
    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).delete('/api/events/does-not-exist').set(auth(adminToken));
    expect(res.status).toBe(404);
  });
});