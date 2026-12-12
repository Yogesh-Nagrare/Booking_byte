import { z } from 'zod';

export const eventCategory = z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'FESTIVAL', 'OTHER']);
const startsAt = z.string().datetime({ offset: true }).transform((value) => new Date(value));

const editableFields = {
  code: z
    .string()
    .trim()
    .min(3)
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, 'Code may contain letters, digits and dashes only'),
  name: z.string().trim().min(2).max(120),
  venue: z.string().trim().min(2).max(120),
  category:eventCategory,
  startsAt,
  pricePaise: z.number().int().min(0).max(10_000_000),
};

export const createEventSchema = z
  .object({ ...editableFields, capacity: z.number().int().min(1).max(100_000) })
  .strict();

/** Partial update. Seat fields are rejected because .strict() forbids unknown keys. */
export const updateEventSchema = z
  .object(editableFields)
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'At least one field is required');
  
export const addSeatsSchema = z.object({ seats: z.number().int().min(1).max(100_000) }).strict();