import { ConflictError, NotFoundError } from '../../common/errors';

export interface Ticket {
  id: string;
  reference: string;
  tickets: number;
  status: 'CONFIRMED' | 'CANCELLED';
  checkedInAt: Date | null;
  eventName: string;
}

export interface CheckInRepository {
  findByReference(reference: string): Promise<Ticket | null>;
  /** Atomically marks a confirmed, unused booking. Returns false if it no longer qualifies. */
  markCheckedIn(id: string, at: Date): Promise<boolean>;
}

export class CheckInService {
  constructor(
    private readonly repo: CheckInRepository,
    private readonly clock: { now(): Date },
  ) {}

  async checkIn(input: string) {
    const ticket = await this.repo.findByReference(input.trim().toUpperCase());
    if (!ticket) throw new NotFoundError('BOOKING_NOT_FOUND', 'No booking matches this code.');
    if (ticket.status === 'CANCELLED') throw new ConflictError('BOOKING_CANCELLED', 'This booking was cancelled.');

    const at = this.clock.now();
    if (!(await this.repo.markCheckedIn(ticket.id, at))) {
      throw new ConflictError('ALREADY_CHECKED_IN', 'This ticket has already been used.');
    }
    return { reference: ticket.reference, tickets: ticket.tickets, eventName: ticket.eventName, checkedInAt: at };
  }
}
