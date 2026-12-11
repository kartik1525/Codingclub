import { useQuery, useQueryClient } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { getProjectsSync } from '../../data/providers/static.provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useProjectsQuery(filters = {}) {
  return useQuery({
    queryKey: queryKeys.projects(filters),
    queryFn: ({ signal }) => contentProvider.getProjects({ ...filters, signal }),
    initialData: !isApiMode ? () => getProjectsSync() : undefined,
    staleTime: STALE_TIMES.projects,
    gcTime: GC_TIMES.long,
  });
}

export function useProjectDetailsQuery(slug, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.projectDetails(slug),
    queryFn: ({ signal }) => contentProvider.getProjectBySlug(slug, { signal }),
    enabled: Boolean(slug) && enabled,
    staleTime: STALE_TIMES.projects,
    gcTime: GC_TIMES.long,
  });
}

export function usePrefetchProjectDetails() {
  const qc = useQueryClient();
  return (slug) => {
    if (!isApiMode || !slug) return;
    qc.prefetchQuery({
      queryKey: queryKeys.projectDetails(slug),
      queryFn: ({ signal }) => contentProvider.getProjectBySlug(slug, { signal }),
      staleTime: STALE_TIMES.projects,
    });
  };
}
