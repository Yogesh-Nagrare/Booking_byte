import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { buildContainer } from '../../src/container';
import { createApp } from '../../src/app';
import { resetDatabase } from '../helpers/db';
import { createUserWithToken } from '../helpers/auth';

const container = buildContainer();
const app = createApp(container);
const prisma = container.prisma;

const NAGPUR = { address: 'Civil Lines, Nagpur', latitude: 21.1458, longitude: 79.0882 };
const WARDHA = { address: 'Wardha', latitude: 20.7453, longitude: 78.6022 }; // about 67 km from Nagpur
const HYDERABAD = { address: 'Banjara Hills, Hyderabad', latitude: 17.385, longitude: 78.4867 }; // about 423 km from Nagpur
const FROM_NAGPUR = 'lat=21.1458&lng=79.0882';

const base = {
  venue: 'Main Hall',
  category: 'CONCERT' as const,
  startsAt: new Date('2030-06-01T12:00:00.000Z'),
  pricePaise: 50000,
  capacity: 100,
  seatsAvailable: 100,
};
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
const search = (qs: string) => request(app).get(`/api/events/search?${qs}`).set(auth(userToken));
const codes = (res: { body: { items: { code: string }[] } }) => res.body.items.map((e) => e.code);

beforeEach(async () => {
  await resetDatabase(prisma);
  adminToken = (await createUserWithToken(container, 'ADMIN', 'admin@example.com')).token;
  userToken = (await createUserWithToken(container, 'USER', 'user@example.com')).token;
  await prisma.event.createMany({
    data: [
      { ...base, code: 'NGP-1', name: 'Nagpur Expo', ...NAGPUR },
      { ...base, code: 'WRD-1', name: 'Wardha Fest', category: 'FESTIVAL', ...WARDHA },
      { ...base, code: 'HYD-1', name: 'Hyderabad Show', ...HYDERABAD },
      { ...base, code: 'ONLINE', name: 'Online Talk' },
      { ...base, code: 'OLD-NGP', name: 'Old Nagpur Show', startsAt: new Date('2020-01-01T10:00:00.000Z'), ...NAGPUR },
    ],
  });
});
afterAll(() => prisma.$disconnect());

describe('events with a location', () => {
  const create = (body: object) => request(app).post('/api/events').set(auth(adminToken)).send(body);

  it('stores and returns the address and coordinates', async () => {
    const res = await create({ ...validEvent, ...NAGPUR });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject(NAGPUR);
  });

  it('returns nulls when no location is given', async () => {
    const res = await create(validEvent);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ address: null, latitude: null, longitude: null });
  });

  it.each([
    [{ latitude: 91, longitude: 79 }, 'latitude'],
    [{ latitude: 21, longitude: -181 }, 'longitude'],
    [{ latitude: '21', longitude: 79 }, 'latitude'],
    [{ latitude: 21 }, 'latitude'],
    [{ longitude: 79 }, 'latitude'],
  ])('rejects invalid coordinates %j', async (coords, field) => {
    const res = await create({ ...validEvent, ...coords });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toContain(field);
  });

  it('sets, then clears, a location with PUT', async () => {
    const { body: created } = await create(validEvent);
    const put = (body: object) => request(app).put(`/api/events/${created.id}`).set(auth(adminToken)).send(body);

    const set = await put(WARDHA);
    expect(set.status).toBe(200);
    expect(set.body).toMatchObject(WARDHA);

    const cleared = await put({ address: null, latitude: null, longitude: null });
    expect(cleared.status).toBe(200);
    expect(cleared.body).toMatchObject({ address: null, latitude: null, longitude: null });
  });

  it('keeps the location when other fields are edited', async () => {
    const { body: created } = await create({ ...validEvent, ...NAGPUR });
    const res = await request(app)
      .put(`/api/events/${created.id}`)
      .set(auth(adminToken))
      .send({ name: 'Renamed Fest' });
    expect(res.body).toMatchObject({ name: 'Renamed Fest', ...NAGPUR });
  });

  it('rejects a PUT that sets only one coordinate', async () => {
    const { body: created } = await create(validEvent);
    const res = await request(app)
      .put(`/api/events/${created.id}`)
      .set(auth(adminToken))
      .send({ latitude: 21.1 });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/events/search near a point', () => {
  it('returns only upcoming events with coordinates inside the radius, with their distance', async () => {
    const res = await search(`${FROM_NAGPUR}&radiusKm=100&sort=distance`);
    expect(res.status).toBe(200);
    expect(codes(res)).toEqual(['NGP-1', 'WRD-1']);
    const [here, wardha] = res.body.items;
    expect(here.distanceKm).toBeLessThan(1);
    expect(wardha.distanceKm).toBeGreaterThan(60);
    expect(wardha.distanceKm).toBeLessThan(75);
    expect(res.body.total).toBe(2);
  });

  it('defaults to a 25 km radius', async () => {
    expect(codes(await search(FROM_NAGPUR))).toEqual(['NGP-1']);
  });

    it('sorts nearest first or farthest first', async () => {
    const asc = await search(`${FROM_NAGPUR}&radiusKm=500&sort=distance`);
    expect(codes(asc)).toEqual(['NGP-1', 'WRD-1', 'HYD-1']);
    const desc = await search(`${FROM_NAGPUR}&radiusKm=500&sort=distance&order=desc`);
    expect(codes(desc)).toEqual(['HYD-1', 'WRD-1', 'NGP-1']);
  });

  it('combines the radius with other filters', async () => {
    expect(codes(await search(`${FROM_NAGPUR}&radiusKm=100&category=FESTIVAL`))).toEqual(['WRD-1']);
  });

    it('paginates distance-sorted results', async () => {
    const res = await search(`${FROM_NAGPUR}&radiusKm=500&sort=distance&pageSize=2&page=2`);
    expect(codes(res)).toEqual(['HYD-1']);
    expect(res.body).toMatchObject({ total: 3, totalPages: 2, page: 2 });
  });

  it('reports the in-radius total when sorting by date', async () => {
    const res = await search(`${FROM_NAGPUR}&radiusKm=100&pageSize=1`);
    expect(res.body).toMatchObject({ total: 2, totalPages: 2 });
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].distanceKm).toEqual(expect.any(Number));
  });

  it('omits distanceKm and still returns the location fields without a location search', async () => {
    const res = await search('');
    const nagpur = res.body.items.find((e: { code: string }) => e.code === 'NGP-1');
    const online = res.body.items.find((e: { code: string }) => e.code === 'ONLINE');
    expect(nagpur).toMatchObject(NAGPUR);
    expect(nagpur.distanceKm).toBeUndefined();
    expect(online).toMatchObject({ address: null, latitude: null, longitude: null });
  });

  it.each([
    'lat=21',
    'lng=79',
    'radiusKm=10',
    'lat=91&lng=79',
    'lat=21&lng=abc',
    'lat=&lng=79',
    `${FROM_NAGPUR}&radiusKm=0`,
    `${FROM_NAGPUR}&radiusKm=501`,
  ])('rejects invalid location query %s with 400', async (qs) => {
    const res = await search(qs);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects distance sorting without a location', async () => {
    const res = await search('sort=distance');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DISTANCE_SORT_NEEDS_LOCATION');
  });
});