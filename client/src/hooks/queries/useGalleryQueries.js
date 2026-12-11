import { useQuery, useQueryClient } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useGalleriesQuery(filters = {}) {
  return useQuery({
    queryKey: queryKeys.galleries(filters),
    queryFn: ({ signal }) => contentProvider.getGalleries({ ...filters, signal }),
    staleTime: STALE_TIMES.galleries,
    gcTime: GC_TIMES.long,
  });
}

export function useGalleryDetailsQuery(slug, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.galleryDetails(slug),
    queryFn: ({ signal }) => contentProvider.getGalleryBySlug(slug, { signal }),
    enabled: Boolean(slug) && enabled,
    staleTime: STALE_TIMES.galleries,
    gcTime: GC_TIMES.long,
  });
}

export function usePrefetchGalleryDetails() {
  const qc = useQueryClient();
  return (slug) => {
    if (!isApiMode || !slug) return;
    qc.prefetchQuery({
      queryKey: queryKeys.galleryDetails(slug),
      queryFn: ({ signal }) => contentProvider.getGalleryBySlug(slug, { signal }),
      staleTime: STALE_TIMES.galleries,
    });
  };
}
