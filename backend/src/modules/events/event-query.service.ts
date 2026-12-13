import type { Clock } from '../../common/clock';
import { ValidationError } from '../../common/errors';
import { DEFAULT_PAGE_SIZE, type Paged } from '../../common/pagination';
import type { EventFilters, EventQueryRepository, EventSearchItem, EventSort, SortOrder } from './event-query.repository';

export interface EventSearchInput extends EventFilters {
  sort?: EventSort;
  order?: SortOrder;
  page?: number;
  pageSize?: number;
}

/** Read side of events: upcoming list and search. Writes live in EventService. */
export class EventQueryService {
  constructor(
    private readonly events: EventQueryRepository,
    private readonly clock: Clock,
  ) {}

  async search(input: EventSearchInput = {}): Promise<Paged<EventSearchItem>> {
    this.assertOrdered(input.from, input.to, 'INVALID_DATE_RANGE', '"from" must not be after "to"');
    this.assertOrdered(
      input.minPricePaise,
      input.maxPricePaise,
      'INVALID_PRICE_RANGE',
      '"minPricePaise" must not exceed "maxPricePaise"',
    );
    if (input.sort === 'distance' && !input.near) {
      throw new ValidationError('DISTANCE_SORT_NEEDS_LOCATION', 'Sorting by distance needs lat and lng');
    }

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
    const { items, total } = await this.events.search({
      ...input,
      startsAfter: this.clock.now(), // "upcoming" is decided here, using the injected clock
      sort: input.sort ?? 'date',
      order: input.order ?? 'asc',
      page,
      pageSize,
    });

    return { items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
  }

  private assertOrdered(
    min: Date | number | undefined,
    max: Date | number | undefined,
    code: string,
    message: string,
  ): void {
    if (min !== undefined && max !== undefined && Number(min) > Number(max)) {
      throw new ValidationError(code, message);
    }
  }
}