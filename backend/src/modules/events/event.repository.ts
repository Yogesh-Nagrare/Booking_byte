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
  /** Optional location. Coordinates are both set or both null. */
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: Date;
  updatedAt: Date;
}

type LocationFields = Pick<EventRecord, 'address' | 'latitude' | 'longitude'>;

export type NewEvent = Omit<EventRecord, 'id' | 'createdAt' | 'updatedAt' | keyof LocationFields> &
  Partial<LocationFields>;

/** Seats are deliberately not editable here. They change only via booking and add-seats. */
export type EventPatch = Partial<Pick<NewEvent, 'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'pricePaise'>> &
  Partial<LocationFields>;

export interface EventRepository {
  findById(id: string): Promise<EventRecord | null>;
  /** Must reject with ConflictError(EVENT_CODE_TAKEN) on a duplicate code. */
  create(data: NewEvent): Promise<EventRecord>;
  /** Returns null when the event does not exist. Same duplicate-code rule as create. */
  update(id: string, patch: EventPatch): Promise<EventRecord | null>;
  /** Atomically raises capacity and seatsAvailable by `seats`. Returns null when the event does not exist. */
  addSeats(id: string, seats: number): Promise<EventRecord | null>;
  /** Returns false when the event does not exist. */
  delete(id: string): Promise<boolean>;
}