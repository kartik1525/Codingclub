import { useQuery } from '@tanstack/react-query';
import { contentProvider, isApiMode } from '../../data/providers/content-provider.js';
import { getTeamSync } from '../../data/providers/static.provider.js';
import { GC_TIMES, STALE_TIMES } from '../../lib/queryClient.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useTeamQuery(session = null) {
  return useQuery({
    queryKey: queryKeys.team(session),
    queryFn: ({ signal }) => contentProvider.getTeam({ session, signal }),
    initialData: !isApiMode ? () => getTeamSync() : undefined,
    staleTime: STALE_TIMES.team,
    gcTime: GC_TIMES.long,
  });
}

export function useAcademicSessionsQuery() {
  return useQuery({
    queryKey: queryKeys.academicSessions(),
    queryFn: ({ signal }) => contentProvider.getAcademicSessions({ signal }),
    staleTime: STALE_TIMES.team,
    gcTime: GC_TIMES.long,
  });
}
