import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { buildContainer } from '../../src/container';
import { createApp } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createUserWithToken } from '../helpers/auth';

const container = buildContainer();
const app = createApp(container);
const prisma = container.prisma;

type Row = { id: string; canCancel: boolean; event: { name: string } };

let alice: { id: string; token: string };
let bob: { id: string; token: string };
let adminToken: string;
let eventId: string;
let seq = 0;
let refSeq = 0;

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
const seedBooking = (
  userId: string,
  forEventId: string,
  over: { tickets?: number; status?: 'CONFIRMED' | 'CANCELLED'; bookedAt?: Date; cancelledAt?: Date } = {},
) => {
  const tickets = over.tickets ?? 1;
  return prisma.booking.create({
    data: {
      reference: `BK-SEED${++refSeq}`,
      userId,
      eventId: forEventId,
      tickets,
      unitPricePaise: 50000,
      totalPricePaise: 50000 * tickets,
      status: over.status ?? 'CONFIRMED',
      bookedAt: over.bookedAt ?? new Date('2029-01-01T00:00:00.000Z'),
      cancelledAt: over.cancelledAt ?? null,
    },
  });
};
const book = (token: string, id: string, tickets: number) =>
  request(app).post(`/api/events/${id}/book`).set(auth(token)).send({ tickets });
const cancel = (token: string, bookingId: string) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(auth(token));
const mine = (token: string, qs = '') => request(app).get(`/api/bookings/me${qs}`).set(auth(token));
const seatsLeft = async (id = eventId) => (await prisma.event.findUniqueOrThrow({ where: { id } })).seatsAvailable;

beforeEach(async () => {
  await resetDatabase(prisma);
  const a = await createUserWithToken(container, 'USER', 'alice@example.com');
  const b = await createUserWithToken(container, 'USER', 'bob@example.com');
  alice = { id: a.user.id, token: a.token };
  bob = { id: b.user.id, token: b.token };
  adminToken = (await createUserWithToken(container, 'ADMIN', 'admin@example.com')).token;
  eventId = (await makeEvent()).id;
});
afterAll(() => prisma.$disconnect());

describe('POST /api/bookings/:id/cancel', () => {
  it('requires authentication', async () => {
    const booked = await book(alice.token, eventId, 1);
    expect((await request(app).post(`/api/bookings/${booked.body.id}/cancel`)).status).toBe(401);
  });

  it('cancels the owner booking, marks it cancelled and returns the seats', async () => {
    const booked = await book(alice.token, eventId, 3);
    expect(await seatsLeft()).toBe(7);

    const res = await cancel(alice.token, booked.body.id);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: booked.body.id, status: 'CANCELLED' });
    expect(res.body.cancelledAt).toEqual(expect.any(String));
    expect(res.body.idempotencyKey).toBeUndefined();
    expect(await seatsLeft()).toBe(10);
  });

  it("forbids cancelling someone else's booking and changes nothing", async () => {
    const booked = await book(alice.token, eventId, 2);
    const res = await cancel(bob.token, booked.body.id);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_BOOKING_OWNER');
    expect(await seatsLeft()).toBe(8);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.id } })).status).toBe('CONFIRMED');
  });

  it("does not let an admin cancel another user's booking", async () => {
    const booked = await book(alice.token, eventId, 1);
    expect((await cancel(adminToken, booked.body.id)).status).toBe(403);
  });

  it('returns 404 for an unknown booking', async () => {
    const res = await cancel(alice.token, 'does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
  });

  it('cannot cancel twice and returns the seats only once', async () => {
    const booked = await book(alice.token, eventId, 3);
    await cancel(alice.token, booked.body.id);
    const again = await cancel(alice.token, booked.body.id);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_CANCELLED');
    expect(await seatsLeft()).toBe(10);
  });

  it('returns the seats exactly once when the same booking is cancelled in parallel', async () => {
    const booked = await book(alice.token, eventId, 3);
    const results = await Promise.all([cancel(alice.token, booked.body.id), cancel(alice.token, booked.body.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await seatsLeft()).toBe(10);
  }, 60_000);

  it('refuses once the event has started and leaves everything unchanged', async () => {
    const past = await makeEvent({ startsAt: new Date('2020-01-01T10:00:00.000Z'), seatsAvailable: 8 });
    const seeded = await seedBooking(alice.id, past.id, { tickets: 2, bookedAt: new Date('2019-12-01T00:00:00.000Z') });

    const res = await cancel(alice.token, seeded.id);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANCELLATION_CLOSED');
    expect(await seatsLeft(past.id)).toBe(8);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: seeded.id } })).status).toBe('CONFIRMED');
  });

  it('frees seats for other people after a sell-out', async () => {
    const booked = await book(alice.token, eventId, 10);
    const soldOut = await book(bob.token, eventId, 1);
    expect(soldOut.status).toBe(409);
    expect(soldOut.body.error.code).toBe('SOLD_OUT');

    await cancel(alice.token, booked.body.id);

    expect((await book(bob.token, eventId, 1)).status).toBe(201);
  });
});

describe('GET /api/bookings/me', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);
  });

  it('returns an empty page when the user has no bookings', async () => {
    const res = await mine(alice.token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 });
  });

  it('shows a booking right after it is made', async () => {
    const booked = await book(alice.token, eventId, 2);
    const res = await mine(alice.token);
    expect(res.body.items[0]).toMatchObject({ id: booked.body.id, tickets: 2, canCancel: true });
  });

  it('lists only the caller bookings, newest first, with event details', async () => {
    const second = await makeEvent({ code: 'TECH', name: 'Tech Summit' });
    await seedBooking(alice.id, eventId, { bookedAt: new Date('2029-01-01T00:00:00.000Z') });
    await seedBooking(alice.id, second.id, { bookedAt: new Date('2029-02-01T00:00:00.000Z'), tickets: 2 });
    await seedBooking(bob.id, eventId);

    const res = await mine(alice.token);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect((res.body.items as Row[]).map((b) => b.event.name)).toEqual(['Tech Summit', 'Anime Fest']);
    expect(res.body.items[0]).toMatchObject({
      tickets: 2,
      totalPricePaise: 100000,
      status: 'CONFIRMED',
      event: { code: 'TECH', venue: 'Nagpur Arena', category: 'FESTIVAL' },
    });
    expect(res.body.items[0].idempotencyKey).toBeUndefined();
  });

  it('flags canCancel only for confirmed bookings on events that have not started', async () => {
    const past = await makeEvent({ startsAt: new Date('2020-01-01T10:00:00.000Z') });
    await seedBooking(alice.id, eventId, { bookedAt: new Date('2029-01-04T00:00:00.000Z') });
    await seedBooking(alice.id, eventId, {
      bookedAt: new Date('2029-01-03T00:00:00.000Z'),
      status: 'CANCELLED',
      cancelledAt: new Date('2029-01-03T01:00:00.000Z'),
    });
    await seedBooking(alice.id, past.id, { bookedAt: new Date('2029-01-02T00:00:00.000Z') });

    const res = await mine(alice.token);

    expect((res.body.items as Row[]).map((b) => b.canCancel)).toEqual([true, false, false]);
  });

  it('paginates', async () => {
    for (let i = 1; i <= 3; i++) {
      await seedBooking(alice.id, eventId, { bookedAt: new Date(`2029-01-0${i}T00:00:00.000Z`) });
    }
    const res = await mine(alice.token, '?page=2&pageSize=2');
    expect(res.body.items).toHaveLength(1);
    expect(res.body).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
  });

  it.each(['page=0', 'pageSize=101', 'foo=1'])('rejects invalid query %s with 400', async (qs) => {
    const res = await mine(alice.token, `?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});