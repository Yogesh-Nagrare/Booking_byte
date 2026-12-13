import { describe, it, expect, beforeEach } from 'vitest';
import { EventService } from '../../src/modules/events/event.service';
import { FixedClock, InMemoryEventRepository } from '../helpers/fakes';

const base = {
  code: 'E-1',
  name: 'Anime Fest',
  venue: 'Nagpur Arena',
  category: 'FESTIVAL' as const,
  startsAt: new Date('2027-02-01T12:00:00.000Z'),
  pricePaise: 50000,
  capacity: 100,
};
const location = { address: 'Civil Lines, Nagpur', latitude: 21.1458, longitude: 79.0882 };

describe('EventService location', () => {
  let service: EventService;

  beforeEach(() => {
    service = new EventService(new InMemoryEventRepository(), new FixedClock(new Date('2027-01-01T00:00:00.000Z')));
  });

  it('stores the address and coordinates on create', async () => {
    expect(await service.create({ ...base, ...location })).toMatchObject(location);
  });

  it('stores nulls when no location is given', async () => {
    expect(await service.create(base)).toMatchObject({ address: null, latitude: null, longitude: null });
  });

  it('sets a location on update', async () => {
    const created = await service.create(base);
    expect(await service.update(created.id, location)).toMatchObject(location);
  });

  it('clears a location on update when given nulls', async () => {
    const created = await service.create({ ...base, ...location });
    const cleared = await service.update(created.id, { address: null, latitude: null, longitude: null });
    expect(cleared).toMatchObject({ address: null, latitude: null, longitude: null });
  });

  it('leaves the location alone when it is not part of the update', async () => {
    const created = await service.create({ ...base, ...location });
    expect(await service.update(created.id, { name: 'Renamed' })).toMatchObject(location);
  });
});