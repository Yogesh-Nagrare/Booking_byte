import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { buildContainer } from '../../src/container';
import { createApp } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createUserWithToken } from '../helpers/auth';

const container = buildContainer();
const app = createApp(container);
const prisma = container.prisma;

let userId: string;
let userToken: string;
let adminToken: string;
let eventId: string;
let seq = 0;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const makeEvent = (over: Record<string, unknown> = {}) =>
  prisma.event.create({
    data: {
      code: `EV-${++seq}`,
      name: 'Anime Fest',
      venue: 'Nagpur Arena',
      category: 'FESTIVAL',
      startsAt: new Date('2030-06-01T12:00:00.000Z'),
      pricePaise: 50000,
      capacity: 10,
      seatsAvailable: 10,
      ...over,
    },
  });
const book = (id: string, body: unknown, key?: string) => {
  const req = request(app).post(`/api/events/${id}/book`).set(auth(userToken));
  return (key ? req.set('Idempotency-Key', key) : req).send(body as object);
};
const seatsLeft = async (id = eventId) => (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;

beforeEach(async () => {
  await resetDatabase(prisma);
  const user = await createUserWithToken(container, 'USER', 'user@example.com');
  userId = user.user.id;
  userToken = user.token;
  adminToken = (await createUserWithToken(container, 'ADMIN', 'admin@example.com')).token;
  eventId = (await makeEvent()).id;
});
afterAll(() => prisma.$disconnect());

describe('POST /api/events/:id/book', () => {
  it('requires authentication', async () => {
    const res = await request(app).post(`/api/events/${eventId}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it('books tickets, stores the record and reduces seats', async () => {
    const res = await book(eventId, { tickets: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventId,
      userId,
      tickets: 2,
      unitPricePaise: 50000,
      totalPricePaise: 100000,
      status: 'CONFIRMED',
      cancelledAt: null,
    });
    expect(res.body.reference).toMatch(/^BK-[0-9A-F]{10}$/);
    expect(res.body.idempotencyKey).toBeUndefined();
    expect(Math.abs(Date.now() - Date.parse(res.body.bookedAt))).toBeLessThan(60_000);
    expect(await seatsLeft()).toBe(8);
  });

  it('keeps the booked price even if the event price changes later', async () => {
    const res = await book(eventId, { tickets: 2 });
    await prisma.event.update({ where: { id: eventId }, data: { pricePaise: 99900 } });
    const row = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row).toMatchObject({ unitPricePaise: 50000, totalPricePaise: 100000 });
  });

  it.each([0, -1, 1.5, '2', null, 101])('rejects tickets=%s with 400 and leaves seats unchanged', async (tickets) => {
    const res = await book(eventId, { tickets });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await seatsLeft()).toBe(10);
  });

  it('rejects a missing tickets field', async () => {
    expect((await book(eventId, {})).status).toBe(400);
  });

  it('rejects more tickets than available with 409 and the remaining count', async () => {
    const res = await book(eventId, { tickets: 11 });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'INSUFFICIENT_SEATS', details: { seatsAvailable: 10 } });
    expect(await seatsLeft()).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('reports SOLD_OUT once all seats are taken', async () => {
    await book(eventId, { tickets: 10 });
    const res = await book(eventId, { tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SOLD_OUT');
  });

  it('rejects an event that has already started', async () => {
    const past = await makeEvent({ startsAt: new Date('2020-01-01T10:00:00.000Z') });
    const res = await book(past.id, { tickets: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(await seatsLeft(past.id)).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await book('does-not-exist', { tickets: 1 });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  describe('idempotency', () => {
    const KEY = 'key-12345678';

    it('replays the original booking for a repeated key', async () => {
      const first = await book(eventId, { tickets: 2 }, KEY);
      const second = await book(eventId, { tickets: 2 }, KEY);
      expect(first.status).toBe(201);
      expect(second.status).toBe(200);
      expect(second.body.id).toBe(first.body.id);
      expect(await prisma.booking.count()).toBe(1);
      expect(await seatsLeft()).toBe(8);
    });

    it('rejects a key reused for a different request', async () => {
      await book(eventId, { tickets: 2 }, KEY);
      const res = await book(eventId, { tickets: 3 }, KEY);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    });

    it('rejects a malformed key', async () => {
      expect((await book(eventId, { tickets: 1 }, 'short')).status).toBe(400);
    });

    it('creates exactly one booking when the same key is sent concurrently', async () => {
      const results = await Promise.all(Array.from({ length: 5 }, () => book(eventId, { tickets: 1 }, KEY)));
      expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
      expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
      expect(await prisma.booking.count()).toBe(1);
      expect(await seatsLeft()).toBe(9);
    }, 60_000);
  });

  describe('concurrency', () => {
    it('never oversells: 15 simultaneous single-ticket bookings for 5 seats', async () => {
      const limited = await makeEvent({ capacity: 5, seatsAvailable: 5 });
      const results = await Promise.all(Array.from({ length: 15 }, () => book(limited.id, { tickets: 1 })));

      expect(results.filter((r) => r.status === 201)).toHaveLength(5);
      const rejected = results.filter((r) => r.status !== 201);
      expect(rejected).toHaveLength(10);
      expect(rejected.every((r) => r.status === 409 && r.body.error.code === 'SOLD_OUT')).toBe(true);
      expect(await seatsLeft(limited.id)).toBe(0);
      expect(await prisma.booking.count({ where: { eventId: limited.id } })).toBe(5);
    }, 60_000);

    it('never oversells with multi-ticket bookings: 6 requests of 2 tickets for 5 seats', async () => {
      const limited = await makeEvent({ capacity: 5, seatsAvailable: 5 });
      const results = await Promise.all(Array.from({ length: 6 }, () => book(limited.id, { tickets: 2 })));

      expect(results.filter((r) => r.status === 201)).toHaveLength(2);
      const rejected = results.filter((r) => r.status !== 201);
      expect(rejected.every((r) => r.status === 409 && r.body.error.code === 'INSUFFICIENT_SEATS')).toBe(true);
      expect(await seatsLeft(limited.id)).toBe(1);
      expect(await prisma.booking.count({ where: { eventId: limited.id } })).toBe(2);
    }, 60_000);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  const addSeats = (id: string, body: unknown, token = adminToken) =>
    request(app).post(`/api/events/${id}/add-seats`).set(auth(token)).send(body as object);

  it('requires authentication', async () => {
    expect((await request(app).post(`/api/events/${eventId}/add-seats`).send({ seats: 5 })).status).toBe(401);
  });

  it('is forbidden for non-admin users', async () => {
    const res = await addSeats(eventId, { seats: 5 }, userToken);
    expect(res.status).toBe(403);
    expect(await seatsLeft()).toBe(10);
  });

  it('raises capacity and available seats for an admin', async () => {
    const res = await addSeats(eventId, { seats: 5 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ capacity: 15, seatsAvailable: 15 });
  });

  it('lets people book again after a sell-out', async () => {
    await book(eventId, { tickets: 10 });
    expect((await book(eventId, { tickets: 1 })).status).toBe(409);
    await addSeats(eventId, { seats: 3 });
    expect((await book(eventId, { tickets: 3 })).status).toBe(201);
    expect(await seatsLeft()).toBe(0);
  });

  it.each([0, -5, 1.5, 'x'])('rejects seats=%s with 400', async (seats) => {
    expect((await addSeats(eventId, { seats })).status).toBe(400);
  });

  it('rejects unknown fields and missing seats', async () => {
    expect((await addSeats(eventId, {})).status).toBe(400);
    expect((await addSeats(eventId, { seats: 5, capacity: 99 })).status).toBe(400);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await addSeats('does-not-exist', { seats: 5 })).status).toBe(404);
  });
});

describe('DELETE /api/events/:id with bookings', () => {
  it('is blocked with 409 EVENT_HAS_BOOKINGS and keeps the event', async () => {
    await book(eventId, { tickets: 1 });
    const res = await request(app).delete(`/api/events/${eventId}`).set(auth(adminToken));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    expect(await prisma.event.count({ where: { id: eventId } })).toBe(1);
  });
});