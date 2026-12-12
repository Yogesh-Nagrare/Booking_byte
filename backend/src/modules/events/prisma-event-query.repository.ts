import type { Prisma, PrismaClient } from '@prisma/client';
import type { EventQueryRepository, EventSearchCriteria, EventSearchResult } from './event-query.repository';

const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });

export class PrismaEventQueryRepository implements EventQueryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async search(criteria: EventSearchCriteria): Promise<EventSearchResult> {
    const where = this.buildWhere(criteria);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.event.findMany({
        where,
        orderBy: this.buildOrderBy(criteria),
        skip: (criteria.page - 1) * criteria.pageSize,
        take: criteria.pageSize,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { items, total };
  }

  /** Prisma ignores undefined values, so absent filters simply drop out. */
  private buildWhere(c: EventSearchCriteria): Prisma.EventWhereInput {
    return {
      startsAt: { gt: c.startsAfter, gte: c.from, lte: c.to },
      category: c.category,
      name: c.name ? contains(c.name) : undefined,
      venue: c.venue ? contains(c.venue) : undefined,
      pricePaise: { gte: c.minPricePaise, lte: c.maxPricePaise },
      OR: c.q ? [{ name: contains(c.q) }, { venue: contains(c.q) }, { code: contains(c.q) }] : undefined,
    };
  }

  private buildOrderBy(c: EventSearchCriteria): Prisma.EventOrderByWithRelationInput[] {
    const primary = c.sort === 'price' ? { pricePaise: c.order } : { startsAt: c.order };
    return [primary, { id: 'asc' }]; // id tie-breaker keeps pagination stable
  }
}