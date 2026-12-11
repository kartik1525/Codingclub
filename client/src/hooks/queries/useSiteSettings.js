import { useQuery, useQueryClient } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { getSettingsSync } from '../../data/providers/static.provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useSiteSettingsQuery() {
  return useQuery({
    queryKey: queryKeys.siteSettings(),
    queryFn: ({ signal }) => contentProvider.getSettings({ signal }),
    initialData: !isApiMode ? () => getSettingsSync() : undefined,
    staleTime: STALE_TIMES.siteSettings,
    gcTime: GC_TIMES.long,
  });
}

export function usePrefetchSiteSettings() {
  const qc = useQueryClient();
  return () => {
    if (!isApiMode) return;
    qc.prefetchQuery({
      queryKey: queryKeys.siteSettings(),
      queryFn: ({ signal }) => contentProvider.getSettings({ signal }),
      staleTime: STALE_TIMES.siteSettings,
    });
  };
}
