import { describe, expect, it } from 'vitest';
import { CheckInService, type CheckInRepository, type Ticket } from '../src/modules/checkin/checkin.service';

const now = new Date('2030-01-01T10:00:00Z');

const setup = (over: Partial<Ticket> = {}) => {
  const ticket: Ticket = { id: 'b1', reference: 'BK-ABC', tickets: 4, status: 'CONFIRMED', checkedInAt: null, eventName: 'TechFest', ...over };
  const repo: CheckInRepository = {
    findByReference: async (reference) => (reference === ticket.reference ? { ...ticket } : null),
    markCheckedIn: async (_id, at) => {
      if (ticket.status !== 'CONFIRMED' || ticket.checkedInAt) return false;
      ticket.checkedInAt = at;
      return true;
    },
  };
  return new CheckInService(repo, { now: () => now });
};

describe('CheckInService', () => {
  it('admits the whole group once, ignoring case and spaces', async () => {
    await expect(setup().checkIn(' bk-abc ')).resolves.toEqual({
      reference: 'BK-ABC', tickets: 4, eventName: 'TechFest', checkedInAt: now,
    });
  });

  it('rejects a second scan', async () => {
    const service = setup();
    await service.checkIn('BK-ABC');
    await expect(service.checkIn('BK-ABC')).rejects.toMatchObject({ code: 'ALREADY_CHECKED_IN' });
  });

  it('rejects a cancelled booking', async () => {
    await expect(setup({ status: 'CANCELLED' }).checkIn('BK-ABC')).rejects.toMatchObject({ code: 'BOOKING_CANCELLED' });
  });

  it('rejects an unknown reference', async () => {
    await expect(setup().checkIn('BK-NOPE')).rejects.toMatchObject({ code: 'BOOKING_NOT_FOUND' });
  });
});
