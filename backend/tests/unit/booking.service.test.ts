import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BookingService } from '../../src/modules/bookings/booking.service';
import type { EventRecord } from '../../src/modules/events/event.repository';
import { FixedClock, InMemoryBookingRepository, InMemoryEventRepository } from '../helpers/fakes';

const now = new Date('2027-01-01T00:00:00.000Z');
const KEY = 'key-12345678';

describe('BookingService.book', () => {
  let events: InMemoryEventRepository;
  let bookings: InMemoryBookingRepository;
  let service: BookingService;
  let event: EventRecord;

  const seatsLeft = () => events.events[0].seatsAvailable;
  const book = (tickets: number, over: { userId?: string; idempotencyKey?: string; eventId?: string } = {}) =>
    service.book({ userId: 'user-1', eventId: event.id, tickets, ...over });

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

  it('books tickets, reduces seats and snapshots the price', async () => {
    const { booking, replayed } = await book(3);
    expect(replayed).toBe(false);
    expect(booking).toMatchObject({
      userId: 'user-1',
      eventId: event.id,
      tickets: 3,
      unitPricePaise: 50000,
      totalPricePaise: 150000,
      status: 'CONFIRMED',
      bookedAt: now,
    });
    expect(seatsLeft()).toBe(7);
  });

  it('allows booking every remaining seat', async () => {
    await book(10);
    expect(seatsLeft()).toBe(0);
  });

  it.each([0, -1, 1.5, Number.NaN, 101])('rejects an invalid ticket count (%s) and keeps seats unchanged', async (n) => {
    await expect(book(n)).rejects.toMatchObject({ status: 400, code: 'INVALID_TICKET_COUNT' });
    expect(seatsLeft()).toBe(10);
    expect(bookings.bookings).toHaveLength(0);
  });

  it('rejects more tickets than seats available with the remaining count', async () => {
    await expect(book(11)).rejects.toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_SEATS',
      details: { seatsAvailable: 10 },
    });
    expect(seatsLeft()).toBe(10);
  });

  it('reports SOLD_OUT when no seats are left', async () => {
    await book(10);
    await expect(book(1)).rejects.toMatchObject({ status: 409, code: 'SOLD_OUT' });
  });

  it('rejects an event that has already started', async () => {
    events.events[0].startsAt = new Date('2026-12-31T23:00:00.000Z');
    await expect(book(1)).rejects.toMatchObject({ status: 409, code: 'EVENT_ALREADY_STARTED' });
    expect(seatsLeft()).toBe(10);
  });

  it('rejects an event that starts exactly now', async () => {
    events.events[0].startsAt = now;
    await expect(book(1)).rejects.toMatchObject({ code: 'EVENT_ALREADY_STARTED' });
  });

  it('throws 404 for an unknown event', async () => {
    await expect(book(1, { eventId: 'nope' })).rejects.toMatchObject({ status: 404, code: 'EVENT_NOT_FOUND' });
  });

  describe('idempotency', () => {
    it('replays the same booking for a repeated key without taking more seats', async () => {
      const first = await book(2, { idempotencyKey: KEY });
      const second = await book(2, { idempotencyKey: KEY });
      expect(second.replayed).toBe(true);
      expect(second.booking.id).toBe(first.booking.id);
      expect(bookings.bookings).toHaveLength(1);
      expect(seatsLeft()).toBe(8);
    });

    it('rejects a key reused for a different request', async () => {
      await book(2, { idempotencyKey: KEY });
      await expect(book(3, { idempotencyKey: KEY })).rejects.toMatchObject({
        status: 409,
        code: 'IDEMPOTENCY_KEY_REUSED',
      });
      expect(seatsLeft()).toBe(8);
    });

    it('scopes keys per user', async () => {
      await book(1, { idempotencyKey: KEY, userId: 'user-1' });
      const other = await book(1, { idempotencyKey: KEY, userId: 'user-2' });
      expect(other.replayed).toBe(false);
      expect(seatsLeft()).toBe(8);
    });

    it('replays when a concurrent request wins the race between lookup and insert', async () => {
      const first = await book(2, { idempotencyKey: KEY });
      vi.spyOn(bookings, 'findByIdempotencyKey').mockResolvedValueOnce(null); // lookup misses, as in a race
      const second = await book(2, { idempotencyKey: KEY });
      expect(second.replayed).toBe(true);
      expect(second.booking.id).toBe(first.booking.id);
      expect(seatsLeft()).toBe(8);
    });
  });
});