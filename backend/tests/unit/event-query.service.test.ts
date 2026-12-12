import { describe, it, expect, beforeEach } from 'vitest';
import { EventQueryService } from '../../src/modules/events/event-query.service';
import { FixedClock, InMemoryEventQueryRepository } from '../helpers/fakes';

const now = new Date('2027-01-01T00:00:00.000Z');

describe('EventQueryService', () => {
  let repo: InMemoryEventQueryRepository;
  let service: EventQueryService;

  beforeEach(() => {
    repo = new InMemoryEventQueryRepository();
    service = new EventQueryService(repo, new FixedClock(now));
  });

  it('only asks for events that start after the current time', async () => {
    await service.search();
    expect(repo.lastCriteria?.startsAfter).toEqual(now);
  });

  it('applies default sort, order and paging', async () => {
    await service.search();
    expect(repo.lastCriteria).toMatchObject({ sort: 'date', order: 'asc', page: 1, pageSize: 20 });
  });

  it('passes filters, sorting and paging through to the repository', async () => {
    const from = new Date('2027-02-01T00:00:00.000Z');
    await service.search({
      q: 'jazz',
      category: 'CONCERT',
      from,
      minPricePaise: 100,
      maxPricePaise: 500,
      sort: 'price',
      order: 'desc',
      page: 2,
      pageSize: 5,
    });
    expect(repo.lastCriteria).toMatchObject({
      q: 'jazz',
      category: 'CONCERT',
      from,
      minPricePaise: 100,
      maxPricePaise: 500,
      sort: 'price',
      order: 'desc',
      page: 2,
      pageSize: 5,
    });
  });

  it('returns page metadata with totalPages rounded up', async () => {
    repo.result = { items: [], total: 45 };
    const page = await service.search({ pageSize: 20 });
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 45, totalPages: 3 });
  });

  it('reports zero pages when nothing matches', async () => {
    expect((await service.search()).totalPages).toBe(0);
  });

  it('rejects a date range where from is after to', async () => {
    await expect(
      service.search({ from: new Date('2027-03-02T00:00:00.000Z'), to: new Date('2027-03-01T00:00:00.000Z') }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_DATE_RANGE' });
    expect(repo.lastCriteria).toBeUndefined();
  });

  it('rejects a price range where min is above max', async () => {
    await expect(service.search({ minPricePaise: 500, maxPricePaise: 100 })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_PRICE_RANGE',
    });
  });

  it('accepts equal range bounds', async () => {
    const day = new Date('2027-03-01T00:00:00.000Z');
    await expect(service.search({ from: day, to: day, minPricePaise: 100, maxPricePaise: 100 })).resolves.toBeDefined();
  });
});