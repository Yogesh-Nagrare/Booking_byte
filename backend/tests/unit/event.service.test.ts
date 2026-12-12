import { describe, it, expect, beforeEach } from 'vitest';
import { EventService } from '../../src/modules/events/event.service';
import { FixedClock, InMemoryEventRepository } from '../helpers/fakes';

const now = new Date('2027-01-01T00:00:00.000Z');
const valid = {
  code: 'anime-d1',
  name: 'Anime Fest Day 1',
  venue: 'Nagpur Arena',
  category: 'FESTIVAL' as const,
  startsAt: new Date('2027-02-01T12:00:00.000Z'),
  pricePaise: 49900,
  capacity: 200,
};

describe('EventService', () => {
  let repo: InMemoryEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new InMemoryEventRepository();
    service = new EventService(repo, new FixedClock(now));
  });

  describe('create', () => {
    it('starts with all seats available', async () => {
      const event = await service.create(valid);
      expect(event.capacity).toBe(200);
      expect(event.seatsAvailable).toBe(200);
    });

    it('normalizes the code to uppercase', async () => {
      expect((await service.create(valid)).code).toBe('ANIME-D1');
    });

    it('rejects an event that starts in the past', async () => {
      const past = { ...valid, startsAt: new Date('2026-12-31T23:59:59.000Z') };
      await expect(service.create(past)).rejects.toMatchObject({ status: 400, code: 'EVENT_IN_PAST' });
      expect(repo.events).toHaveLength(0);
    });

    it('rejects an event that starts exactly now', async () => {
      await expect(service.create({ ...valid, startsAt: now })).rejects.toMatchObject({ code: 'EVENT_IN_PAST' });
    });

    it('rejects a duplicate code, ignoring case', async () => {
      await service.create(valid);
      await expect(service.create({ ...valid, code: 'ANIME-d1' })).rejects.toMatchObject({
        status: 409,
        code: 'EVENT_CODE_TAKEN',
      });
    });
  });

  describe('getById', () => {
    it('returns the event', async () => {
      const created = await service.create(valid);
      expect(await service.getById(created.id)).toEqual(created);
    });

    it('throws 404 for an unknown id', async () => {
      await expect(service.getById('nope')).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' });
    });
  });

  describe('update', () => {
    it('changes only the provided fields and never touches seats', async () => {
      const created = await service.create(valid);
      const updated = await service.update(created.id, { name: 'Renamed' });
      expect(updated.name).toBe('Renamed');
      expect(updated.venue).toBe('Nagpur Arena');
      expect(updated.seatsAvailable).toBe(200);
    });

    it('normalizes an updated code', async () => {
      const created = await service.create(valid);
      expect((await service.update(created.id, { code: 'new-code' })).code).toBe('NEW-CODE');
    });

    it('allows keeping the same code', async () => {
      const created = await service.create(valid);
      await expect(service.update(created.id, { code: 'anime-d1' })).resolves.toBeDefined();
    });

    it('rejects a code used by another event', async () => {
      await service.create(valid);
      const other = await service.create({ ...valid, code: 'OTHER-1' });
      await expect(service.update(other.id, { code: 'anime-d1' })).rejects.toMatchObject({
        status: 409,
        code: 'EVENT_CODE_TAKEN',
      });
    });

    it('rejects moving the start into the past', async () => {
      const created = await service.create(valid);
      await expect(
        service.update(created.id, { startsAt: new Date('2026-06-01T00:00:00.000Z') }),
      ).rejects.toMatchObject({ code: 'EVENT_IN_PAST' });
    });

    it('throws 404 for an unknown id', async () => {
      await expect(service.update('nope', { name: 'X' })).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('delete', () => {
    it('removes the event', async () => {
      const created = await service.create(valid);
      await service.delete(created.id);
      expect(repo.events).toHaveLength(0);
    });

    it('throws 404 for an unknown id', async () => {
      await expect(service.delete('nope')).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' });
    });
  });
});