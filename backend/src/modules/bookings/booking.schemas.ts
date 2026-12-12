import { z } from 'zod';
import { MAX_TICKETS_PER_BOOKING } from './booking.rules';
import { pagingFields } from '../../common/pagination';

export const listMyBookingsSchema = z.object(pagingFields).strict();
export const bookTicketsSchema = z
  .object({ tickets: z.number().int().min(1).max(MAX_TICKETS_PER_BOOKING) })
  .strict();

/** Optional header. When present it must look like a client-generated unique token. */
export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/, 'Idempotency-Key may contain letters, digits, dashes and underscores only')
  .optional();