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
  category: eventCategory,
  startsAt,
  pricePaise: z.number().int().min(0).max(10_000_000),
};

/** null clears a value on update. */
const locationFields = {
  address: z.string().trim().min(1).max(200).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
};

/** Coordinates come as a pair: both set, both null (clear), or both absent. */
const hasMatchingCoordinates = (value: { latitude?: number | null; longitude?: number | null }): boolean =>
  (value.latitude === undefined) === (value.longitude === undefined) &&
  (value.latitude === null) === (value.longitude === null);
const coordinatesMessage = { message: 'Latitude and longitude must be provided together', path: ['latitude'] };

export const createEventSchema = z
  .object({ ...editableFields, ...locationFields, capacity: z.number().int().min(1).max(100_000) })
  .strict()
  .refine(hasMatchingCoordinates, coordinatesMessage);

/** Partial update. Seat fields are rejected because .strict() forbids unknown keys. */
export const updateEventSchema = z
  .object({ ...editableFields, ...locationFields })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'At least one field is required')
  .refine(hasMatchingCoordinates, coordinatesMessage);

export const addSeatsSchema = z.object({ seats: z.number().int().min(1).max(100_000) }).strict();