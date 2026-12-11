import { useQuery } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { getAboutSync, getHomeSync } from '../../data/providers/static.provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useHomeQuery({ today } = {}) {
  return useQuery({
    queryKey: queryKeys.home(),
    queryFn: ({ signal }) => contentProvider.getHome({ signal, today }),
    initialData: !isApiMode ? () => getHomeSync({ today }) : undefined,
    staleTime: STALE_TIMES.home,
    gcTime: GC_TIMES.medium,
  });
}

export function useAboutQuery() {
  return useQuery({
    queryKey: queryKeys.about(),
    queryFn: ({ signal }) => contentProvider.getAbout({ signal }),
    initialData: !isApiMode ? () => getAboutSync() : undefined,
    staleTime: STALE_TIMES.about,
    gcTime: GC_TIMES.long,
  });
}

export function useAnnouncementsQuery(filters = {}) {
  return useQuery({
    queryKey: queryKeys.announcements(filters),
    queryFn: ({ signal }) => contentProvider.getAnnouncements({ ...filters, signal }),
    staleTime: STALE_TIMES.announcements,
    gcTime: GC_TIMES.short,
  });
}

export function useAchievementsQuery(filters = {}) {
  return useQuery({
    queryKey: queryKeys.achievements(filters),
    queryFn: ({ signal }) => contentProvider.getAchievements({ ...filters, signal }),
    staleTime: STALE_TIMES.achievements,
    gcTime: GC_TIMES.long,
  });
}
