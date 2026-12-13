import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchEvents } from '../../api/events';
import { toApiQuery, type EventFilterState } from './search-params';

export function useEvents(filters: EventFilterState) {
  const query = toApiQuery(filters);
  return useQuery({
    queryKey: ['events', query],
    queryFn: () => searchEvents(query),
    placeholderData: keepPreviousData, // keep the old page visible while the next one loads
  });
}