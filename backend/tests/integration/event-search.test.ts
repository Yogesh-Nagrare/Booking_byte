import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { buildContainer } from '../../src/container';
import { createApp } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createUserWithToken } from '../helpers/auth';

const container = buildContainer();
const app = createApp(container);

const base = { venue: 'Nagpur Arena', category: 'CONCERT', capacity: 100, seatsAvailable: 100, pricePaise: 50000 } as const;

let userToken: string;
const get = (path: string) => request(app).get(path).set({ Authorization: `Bearer ${userToken}` });
const codes = (res: { body: { items: { code: string }[] } }) => res.body.items.map((e) => e.code);

beforeEach(async () => {
  await resetDatabase(container.prisma);
  userToken = (await createUserWithToken(container, 'USER', 'user@example.com')).token;
  await container.prisma.event.createMany({
    data: [
      { ...base, code: 'PAST-1', name: 'Old Show', startsAt: new Date('2020-01-01T10:00:00.000Z') },
      { ...base, code: 'JAZZ-1', name: 'Jazz Night', venue: 'Blue Hall', pricePaise: 80000, startsAt: new Date('2030-03-10T18:00:00.000Z') },
      { ...base, code: 'ANIME-1', name: 'Anime Fest', category: 'FESTIVAL', pricePaise: 30000, startsAt: new Date('2030-04-01T09:00:00.000Z') },
      { ...base, code: 'TECH-1', name: 'Tech Summit', venue: 'Convention Centre', category: 'CONFERENCE', pricePaise: 120000, startsAt: new Date('2030-05-20T09:00:00.000Z') },
      { ...base, code: 'CRIC-1', name: 'Cricket Final', venue: 'Civil Lines Ground', category: 'SPORTS', pricePaise: 20000, startsAt: new Date('2030-06-15T14:00:00.000Z') },
    ],
  });
});
afterAll(() => container.prisma.$disconnect());

describe('GET /api/events', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
  });

  it('lists only upcoming events, soonest first, with pagination metadata', async () => {
    const res = await get('/api/events');
    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(['JAZZ-1', 'ANIME-1', 'TECH-1', 'CRIC-1']);
    expect(res.body).toMatchObject({ page: 1, pageSize: 20, total: 4, totalPages: 1 });
  });

  it('paginates', async () => {
    const res = await get('/api/events?page=2&pageSize=3');
    expect(codes(res)).toEqual(['CRIC-1']);
    expect(res.body).toMatchObject({ page: 2, pageSize: 3, total: 4, totalPages: 2 });
  });

  it('returns an empty page beyond the last one', async () => {
    const res = await get('/api/events?page=9');
    expect(res.body.items).toEqual([]);
    expect(res.body.total).toBe(4);
  });

  it.each(['page=0', 'pageSize=101', 'foo=1', 'category=SPORTS'])('rejects invalid query %s with 400', async (qs) => {
    const res = await get(`/api/events?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/events/search', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/events/search')).status).toBe(401);
  });

  it('is not mistaken for GET /:id and never returns past events', async () => {
    const res = await get('/api/events/search?from=2019-01-01');
    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(['JAZZ-1', 'ANIME-1', 'TECH-1', 'CRIC-1']);
  });

  it('filters by name, case-insensitively and partially', async () => {
    expect(codes(await get('/api/events/search?name=jazz'))).toEqual(['JAZZ-1']);
  });

  it('filters by venue, case-insensitively and partially', async () => {
    expect(codes(await get('/api/events/search?venue=nagpur'))).toEqual(['ANIME-1']);
  });

  it('filters by category', async () => {
    expect(codes(await get('/api/events/search?category=SPORTS'))).toEqual(['CRIC-1']);
  });

  it('matches free text q against name, venue and code', async () => {
    expect(codes(await get('/api/events/search?q=summit'))).toEqual(['TECH-1']);
    expect(codes(await get('/api/events/search?q=civil'))).toEqual(['CRIC-1']);
    expect(codes(await get('/api/events/search?q=anime-1'))).toEqual(['ANIME-1']);
  });

  it('filters by date range, treating a date-only "to" as the end of that day', async () => {
    const res = await get('/api/events/search?from=2030-04-01&to=2030-05-20');
    expect(codes(res)).toEqual(['ANIME-1', 'TECH-1']);
  });

  it('treats exact datetime bounds as inclusive', async () => {
    const t = '2030-04-01T09:00:00.000Z';
    expect(codes(await get(`/api/events/search?from=${t}&to=${t}`))).toEqual(['ANIME-1']);
  });

  it('filters by an inclusive price range', async () => {
    const res = await get('/api/events/search?minPricePaise=30000&maxPricePaise=80000');
    expect(codes(res)).toEqual(['JAZZ-1', 'ANIME-1']);
  });

  it('combines filters with AND', async () => {
    expect(codes(await get('/api/events/search?category=CONCERT&minPricePaise=90000'))).toEqual([]);
    expect(codes(await get('/api/events/search?category=CONCERT&maxPricePaise=90000'))).toEqual(['JAZZ-1']);
  });

  it('sorts by price in both directions', async () => {
    const asc = await get('/api/events/search?sort=price&order=asc');
    expect(codes(asc)).toEqual(['CRIC-1', 'ANIME-1', 'JAZZ-1', 'TECH-1']);
    const desc = await get('/api/events/search?sort=price&order=desc');
    expect(codes(desc)).toEqual(['TECH-1', 'JAZZ-1', 'ANIME-1', 'CRIC-1']);
  });

  it('reports the filtered total, not the overall total', async () => {
    const res = await get('/api/events/search?minPricePaise=80000&pageSize=1');
    expect(res.body).toMatchObject({ total: 2, totalPages: 2 });
    expect(res.body.items).toHaveLength(1);
  });

  it('rejects from after to with INVALID_DATE_RANGE', async () => {
    const res = await get('/api/events/search?from=2030-06-01&to=2030-01-01');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DATE_RANGE');
  });

  it('rejects min price above max price with INVALID_PRICE_RANGE', async () => {
    const res = await get('/api/events/search?minPricePaise=500&maxPricePaise=100');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PRICE_RANGE');
  });

  it.each([
    'category=MUSIC',
    'from=not-a-date',
    'to=2030-13-45',
    'minPricePaise=-1',
    'minPricePaise=abc',
    'sort=popularity',
    'pageSize=101',
    'foo=1',
  ])('rejects invalid query %s with 400', async (qs) => {
    const res = await get(`/api/events/search?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});