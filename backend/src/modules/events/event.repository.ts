export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'FESTIVAL' | 'OTHER';

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  pricePaise: number;
  capacity: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export type NewEvent = Omit<EventRecord, 'id' | 'createdAt' | 'updatedAt'>;
/** Seats are deliberately not editable here. They change only via booking and add-seats. */
export type EventPatch = Partial<Pick<NewEvent, 'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'pricePaise'>>;

export interface EventRepository {
  findById(id: string): Promise<EventRecord | null>;
  /** Must reject with ConflictError(EVENT_CODE_TAKEN) on a duplicate code. */
  create(data: NewEvent): Promise<EventRecord>;
  /** Returns null when the event does not exist. Same duplicate-code rule as create. */
  update(id: string, patch: EventPatch): Promise<EventRecord | null>;
  /** Returns false when the event does not exist. */
  delete(id: string): Promise<boolean>;
  
  /** Atomically raises capacity and seatsAvailable by `seats`. Returns null when the event does not exist. */
  addSeats(id: string, seats: number): Promise<EventRecord | null>;
}