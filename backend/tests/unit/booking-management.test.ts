import { describe, it, expect, beforeEach } from 'vitest';
import { BookingService } from '../../src/modules/bookings/booking.service';
import type { EventRecord } from '../../src/modules/events/event.repository';
import { FixedClock, InMemoryBookingRepository, InMemoryEventRepository } from '../helpers/fakes';

const now = new Date('2027-01-01T00:00:00.000Z');

describe('BookingService cancel and list', () => {
  let events: InMemoryEventRepository;
  let bookings: InMemoryBookingRepository;
  let service: BookingService;
  let event: EventRecord;

  const seatsLeft = () => events.events[0].seatsAvailable;
  const book = async (userId: string, tickets = 2) =>
    (await service.book({ userId, eventId: event.id, tickets })).booking;

  beforeEach(async () => {
    events = new InMemoryEventRepository();
    bookings = new InMemoryBookingRepository(events);
    service = new BookingService(bookings, new FixedClock(now));
    event = await events.create({
      code: 'E-1',
      name: 'Anime Fest',
      venue: 'Nagpur Arena',
      category: 'FESTIVAL',
      startsAt: new Date('2027-02-01T10:00:00.000Z'),
      pricePaise: 50000,
      capacity: 10,
      seatsAvailable: 10,
    });
  });

  describe('cancel', () => {
    it('cancels the owner booking, stamps the time and returns the seats', async () => {
      const booking = await book('user-1', 3);
      expect(seatsLeft()).toBe(7);

      const cancelled = await service.cancel('user-1', booking.id);

      expect(cancelled).toMatchObject({ status: 'CANCELLED', cancelledAt: now });
      expect(seatsLeft()).toBe(10);
    });

    it('throws 404 for an unknown booking', async () => {
      await expect(service.cancel('user-1', 'nope')).rejects.toMatchObject({
        status: 404,
        code: 'BOOKING_NOT_FOUND',
      });
    });

    it("refuses to cancel someone else's booking and changes nothing", async () => {
      const booking = await book('user-1');
      await expect(service.cancel('user-2', booking.id)).rejects.toMatchObject({
        status: 403,
        code: 'NOT_BOOKING_OWNER',
      });
      expect(bookings.bookings[0].status).toBe('CONFIRMED');
      expect(seatsLeft()).toBe(8);
    });

    it('cannot cancel twice and returns the seats only once', async () => {
      const booking = await book('user-1', 2);
      await service.cancel('user-1', booking.id);
      await expect(service.cancel('user-1', booking.id)).rejects.toMatchObject({
        status: 409,
        code: 'ALREADY_CANCELLED',
      });
      expect(seatsLeft()).toBe(10);
    });

    it('refuses once the event has started', async () => {
      const booking = await book('user-1');
      events.events[0].startsAt = new Date('2026-12-31T00:00:00.000Z');
      await expect(service.cancel('user-1', booking.id)).rejects.toMatchObject({
        status: 409,
        code: 'CANCELLATION_CLOSED',
      });
      expect(seatsLeft()).toBe(8);
    });

    it('refuses when the event starts exactly now', async () => {
      const booking = await book('user-1');
      events.events[0].startsAt = now;
      await expect(service.cancel('user-1', booking.id)).rejects.toMatchObject({ code: 'CANCELLATION_CLOSED' });
    });
  });

  describe('listForUser', () => {
    it('returns only the caller bookings with an event summary and canCancel', async () => {
      await book('user-1');
      await book('user-2');
      const page = await service.listForUser('user-1');

      expect(page).toMatchObject({ page: 1, pageSize: 20, total: 1, totalPages: 1 });
      expect(page.items[0]).toMatchObject({
        userId: 'user-1',
        canCancel: true,
        event: { code: 'E-1', name: 'Anime Fest', venue: 'Nagpur Arena' },
      });
    });

    it('sets canCancel to false for a cancelled booking', async () => {
      const booking = await book('user-1');
      await service.cancel('user-1', booking.id);
      expect((await service.listForUser('user-1')).items[0].canCancel).toBe(false);
    });

    it('sets canCancel to false once the event has started', async () => {
      await book('user-1');
      events.events[0].startsAt = new Date('2026-12-31T00:00:00.000Z');
      expect((await service.listForUser('user-1')).items[0].canCancel).toBe(false);
    });

    it('paginates and rounds totalPages up', async () => {
      for (let i = 0; i < 3; i++) await book('user-1', 1);
      const page = await service.listForUser('user-1', { page: 2, pageSize: 2 });
      expect(page.items).toHaveLength(1);
      expect(page).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    });

    it('reports zero pages when the user has no bookings', async () => {
      expect(await service.listForUser('user-1')).toMatchObject({ items: [], total: 0, totalPages: 0 });
    });
  });
});