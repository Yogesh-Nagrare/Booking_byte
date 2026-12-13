import { z } from 'zod';
import { pagingFields } from '../../common/pagination';
import { eventCategory } from './event.schemas';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_RADIUS_KM = 25;
export const MAX_RADIUS_KM = 500;

/** ISO datetime, or a plain date meaning the start ("from") or the end ("to") of that UTC day. */
const dateBoundary = (edge: 'start' | 'end') =>
  z
    .union([z.string().datetime({ offset: true }), z.string().regex(DATE_ONLY)])
    .transform((value, ctx) => {
      const iso = DATE_ONLY.test(value) ? `${value}T${edge === 'start' ? '00:00:00.000' : '23:59:59.999'}Z` : value;
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) {
        ctx.addIssue({ code: 'custom', message: 'Invalid date' });
        return z.NEVER;
      }
      return date;
    });

const text = z.string().trim().min(1).max(100);

/** Query-string number in a range. Blank is rejected first, because Number("") would be 0. */
const numberParam = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .transform(Number)
    .pipe(z.number().min(min).max(max)); // z.number() also rejects NaN and Infinity
    
/** GET /api/events: paging only. Filtering lives on /search. */
export const listEventsSchema = z.object(pagingFields).strict();

export const searchEventsSchema = z
  .object({
    q: text.optional(),
    name: text.optional(),
    venue: text.optional(),
    category: eventCategory.optional(),
    from: dateBoundary('start').optional(),
    to: dateBoundary('end').optional(),
    minPricePaise: z.coerce.number().int().min(0).optional(),
    maxPricePaise: z.coerce.number().int().min(0).optional(),
    lat: numberParam(-90, 90).optional(),
    lng: numberParam(-180, 180).optional(),
    radiusKm: numberParam(0.1, MAX_RADIUS_KM).optional(),
    sort: z.enum(['date', 'price', 'distance']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    ...pagingFields,
  })
  .strict()
  .refine((q) => (q.lat === undefined) === (q.lng === undefined), {
    message: 'lat and lng must be provided together',
    path: ['lat'],
  })
  .refine((q) => q.radiusKm === undefined || q.lat !== undefined, {
    message: 'radiusKm needs lat and lng',
    path: ['radiusKm'],
  })
  .transform(({ lat, lng, radiusKm, ...rest }) => ({
    ...rest,
    near:
      lat !== undefined && lng !== undefined
        ? { lat, lng, radiusKm: radiusKm ?? DEFAULT_RADIUS_KM }
        : undefined,
  }));