import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  EventQueryRepository,
  EventSearchCriteria,
  EventSearchResult,
  NearPoint,
} from './event-query.repository';

const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });

const EARTH_RADIUS_KM = 6371;
const round1 = (n: number): number => Math.round(n * 10) / 10;

function withDistance<T extends { id: string }>(event: T, distances: Map<string, number>): T & { distanceKm: number } {
  return { ...event, distanceKm: round1(distances.get(event.id) ?? 0) };
}

export class PrismaEventQueryRepository implements EventQueryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async search(criteria: EventSearchCriteria): Promise<EventSearchResult> {
    const distances = criteria.near ? await this.findNearby(criteria.near, criteria.startsAfter) : undefined;
    const where = this.buildWhere(criteria, distances);

    if (distances && criteria.sort === 'distance') return this.searchByDistance(where, criteria, distances);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.event.findMany({
        where,
        orderBy: this.buildOrderBy(criteria),
        skip: (criteria.page - 1) * criteria.pageSize,
        take: criteria.pageSize,
      }),
      this.prisma.event.count({ where }),
    ]);
    return { items: distances ? items.map((e) => withDistance(e, distances)) : items, total };
  }

  /**
   * Haversine distance computed in SQL for upcoming events that have coordinates.
   * Returns id -> km for those inside the radius. No PostGIS needed at this scale.
   */
  private async findNearby({ lat, lng, radiusKm }: NearPoint, startsAfter: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.$queryRaw<{ id: string; distance_km: number }[]>`
      SELECT id, distance_km FROM (
        SELECT id,
          ${EARTH_RADIUS_KM}::float8 * acos(LEAST(1, GREATEST(-1,
            cos(radians(CAST(${lat} AS double precision))) * cos(radians(latitude)) *
            cos(radians(longitude) - radians(CAST(${lng} AS double precision))) +
            sin(radians(CAST(${lat} AS double precision))) * sin(radians(latitude))
          ))) AS distance_km
        FROM events
        WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND starts_at > ${startsAfter}
      ) nearby
      WHERE distance_km <= CAST(${radiusKm} AS double precision)`;
    return new Map(rows.map((row) => [row.id, row.distance_km]));
  }

  /** Distance ordering cannot be expressed in Prisma, so sort and page the radius-limited set here. */
  private async searchByDistance(
    where: Prisma.EventWhereInput,
    c: EventSearchCriteria,
    distances: Map<string, number>,
  ): Promise<EventSearchResult> {
    const rows = await this.prisma.event.findMany({ where });
    const direction = c.order === 'desc' ? -1 : 1;
    const sorted = rows
      .map((event) => withDistance(event, distances))
      .sort((a, b) => direction * (a.distanceKm - b.distanceKm) || a.id.localeCompare(b.id));
    const start = (c.page - 1) * c.pageSize;
    return { items: sorted.slice(start, start + c.pageSize), total: sorted.length };
  }

  /** Prisma ignores undefined values, so absent filters simply drop out. */
  private buildWhere(c: EventSearchCriteria, distances?: Map<string, number>): Prisma.EventWhereInput {
    return {
      startsAt: { gt: c.startsAfter, gte: c.from, lte: c.to },
      category: c.category,
      name: c.name ? contains(c.name) : undefined,
      venue: c.venue ? contains(c.venue) : undefined,
      pricePaise: { gte: c.minPricePaise, lte: c.maxPricePaise },
      id: distances ? { in: [...distances.keys()] } : undefined,
      OR: c.q ? [{ name: contains(c.q) }, { venue: contains(c.q) }, { code: contains(c.q) }] : undefined,
    };
  }

  private buildOrderBy(c: EventSearchCriteria): Prisma.EventOrderByWithRelationInput[] {
    const primary = c.sort === 'price' ? { pricePaise: c.order } : { startsAt: c.order };
    return [primary, { id: 'asc' }]; // id tie-breaker keeps pagination stable
  }
}