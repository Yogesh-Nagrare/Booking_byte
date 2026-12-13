export type Role = 'USER' | 'ADMIN';
export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE' | 'FESTIVAL' | 'OTHER';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface EventItem {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  pricePaise: number;
  capacity: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Present only on location searches. */
  distanceKm?: number;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Booking {
  id: string;
  reference: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  checkedInAt?: string | null;
}

export interface BookingWithEvent extends Booking {
  canCancel: boolean;
  event: Pick<EventItem, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;
}