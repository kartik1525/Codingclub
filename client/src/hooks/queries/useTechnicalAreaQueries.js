import { useQuery } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { getTechnicalAreasSync } from '../../data/providers/static.provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useTechnicalAreasQuery() {
  return useQuery({
    queryKey: queryKeys.technicalAreas(),
    queryFn: ({ signal }) => contentProvider.getTechnicalAreas({ signal }),
    initialData: !isApiMode ? () => getTechnicalAreasSync() : undefined,
    staleTime: STALE_TIMES.technicalAreas,
    gcTime: GC_TIMES.long,
  });
}

export function useTechnicalAreaDetailsQuery(slug, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.technicalAreaDetails(slug),
    queryFn: ({ signal }) => contentProvider.getTechnicalAreaBySlug(slug, { signal }),
    enabled: Boolean(slug) && enabled,
    staleTime: STALE_TIMES.technicalAreas,
    gcTime: GC_TIMES.long,
  });
}
