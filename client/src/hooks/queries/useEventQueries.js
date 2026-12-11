import { useQuery, useQueryClient } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { getEventsSync } from '../../data/providers/static.provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useEventsQuery({ category, featured, page, limit, today } = {}) {
  const filters = { ...(category && { category }), ...(featured !== undefined && { featured }), ...(page && { page }), ...(limit && { limit }) };
  return useQuery({
    queryKey: queryKeys.events(filters),
    queryFn: ({ signal }) => contentProvider.getEvents({ ...filters, signal, today }),
    initialData: !isApiMode ? () => getEventsSync({ today }) : undefined,
    staleTime: STALE_TIMES.events,
    gcTime: GC_TIMES.medium,
  });
}

export function useEventDetailsQuery(slug, { today, enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.eventDetails(slug),
    queryFn: ({ signal }) => contentProvider.getEventBySlug(slug, { signal, today }),
    enabled: Boolean(slug) && enabled,
    staleTime: STALE_TIMES.events,
    gcTime: GC_TIMES.medium,
  });
}

export function usePrefetchEventDetails() {
  const qc = useQueryClient();
  return (slug) => {
    if (!isApiMode || !slug) return;
    qc.prefetchQuery({
      queryKey: queryKeys.eventDetails(slug),
      queryFn: ({ signal }) => contentProvider.getEventBySlug(slug, { signal }),
      staleTime: STALE_TIMES.events,
    });
  };
}
