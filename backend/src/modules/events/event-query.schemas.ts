import { z } from 'zod';
import { eventCategory } from './event.schemas';
import { pagingFields } from '../../common/pagination';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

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

const paging = {
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
};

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
    sort: z.enum(['date', 'price']).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    ...pagingFields,
  })
  .strict();