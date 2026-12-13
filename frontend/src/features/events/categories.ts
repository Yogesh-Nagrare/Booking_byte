import type { EventCategory } from '../../api/types';

export const CATEGORIES: EventCategory[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'FESTIVAL', 'OTHER'];

export const categoryLabel = (category: EventCategory): string =>
  category.charAt(0) + category.slice(1).toLowerCase();

export const categoryStyles: Record<EventCategory, string> = {
  CONCERT: 'bg-violet-100 text-violet-700',
  CONFERENCE: 'bg-sky-100 text-sky-700',
  SPORTS: 'bg-emerald-100 text-emerald-700',
  THEATRE: 'bg-rose-100 text-rose-700',
  FESTIVAL: 'bg-amber-100 text-amber-700',
  OTHER: 'bg-slate-100 text-slate-700',
};