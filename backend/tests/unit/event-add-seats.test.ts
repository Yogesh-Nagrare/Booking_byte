import { describe, it, expect, beforeEach } from 'vitest';
import { EventService } from '../../src/modules/events/event.service';
import type { EventRecord } from '../../src/modules/events/event.repository';
import { FixedClock, InMemoryEventRepository } from '../helpers/fakes';

const now = new Date('2027-01-01T00:00:00.000Z');

describe('EventService.addSeats', () => {
  let repo: InMemoryEventRepository;
  let service: EventService;
  let event: EventRecord;

  beforeEach(async () => {
    repo = new InMemoryEventRepository();
    service = new EventService(repo, new FixedClock(now));
    event = await service.create({
      code: 'E-1',
      name: 'Anime Fest',
      venue: 'Nagpur Arena',
      category: 'FESTIVAL',
      startsAt: new Date('2027-02-01T12:00:00.000Z'),
      pricePaise: 50000,
      capacity: 200,
    });
  });

  it('raises both capacity and available seats', async () => {
    const updated = await service.addSeats(event.id, 50);
    expect(updated).toMatchObject({ capacity: 250, seatsAvailable: 250 });
  });

  it('keeps already-booked seats booked', async () => {
    repo.events[0].seatsAvailable = 150; // 50 seats are already sold
    const updated = await service.addSeats(event.id, 50);
    expect(updated).toMatchObject({ capacity: 250, seatsAvailable: 200 });
  });

  it.each([0, -5, 1.5, Number.NaN])('rejects an invalid seat count (%s)', async (seats) => {
    await expect(service.addSeats(event.id, seats)).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_SEAT_COUNT',
    });
    expect(repo.events[0].capacity).toBe(200);
  });

  it('throws 404 for an unknown event', async () => {
    await expect(service.addSeats('nope', 10)).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' });
  });
});