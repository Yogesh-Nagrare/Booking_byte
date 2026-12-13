import { describe, it, expect, beforeEach } from 'vitest';
import { EventQueryService } from '../../src/modules/events/event-query.service';
import { FixedClock, InMemoryEventQueryRepository } from '../helpers/fakes';

const near = { lat: 21.1458, lng: 79.0882, radiusKm: 25 };

describe('EventQueryService location search', () => {
  let repo: InMemoryEventQueryRepository;
  let service: EventQueryService;

  beforeEach(() => {
    repo = new InMemoryEventQueryRepository();
    service = new EventQueryService(repo, new FixedClock(new Date('2027-01-01T00:00:00.000Z')));
  });

  it('passes the near point to the repository', async () => {
    await service.search({ near });
    expect(repo.lastCriteria?.near).toEqual(near);
  });

  it('allows sorting by distance when a location is given', async () => {
    await service.search({ near, sort: 'distance', order: 'desc' });
    expect(repo.lastCriteria).toMatchObject({ sort: 'distance', order: 'desc' });
  });

  it('rejects distance sorting without a location', async () => {
    await expect(service.search({ sort: 'distance' })).rejects.toMatchObject({
      status: 400,
      code: 'DISTANCE_SORT_NEEDS_LOCATION',
    });
    expect(repo.lastCriteria).toBeUndefined();
  });

  it('works as before without a location', async () => {
    await service.search();
    expect(repo.lastCriteria?.near).toBeUndefined();
  });
});