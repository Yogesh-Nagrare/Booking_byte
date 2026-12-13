import { apiRequest } from './client';
import type { Booking, BookingWithEvent, Paged } from './types';

export const bookTickets = (eventId: string, tickets: number, idempotencyKey: string) =>
  apiRequest<Booking>(`/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
    headers: { 'Idempotency-Key': idempotencyKey },
  });

export const listMyBookings = (page: number, pageSize: number) =>
  apiRequest<Paged<BookingWithEvent>>('/bookings/me', { query: { page, pageSize } });

export const cancelBooking = (bookingId: string) =>
  apiRequest<Booking>(`/bookings/${bookingId}/cancel`, { method: 'POST' });