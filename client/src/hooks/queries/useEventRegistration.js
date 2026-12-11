import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { publicApi } from '../../api/public-api.js';
import { isApiMode } from '../../data/providers/content-provider.js';
import { queryKeys } from '../../lib/queryKeys.js';

export function useEventRegistrationConfig(slug, enabled = true) {
  return useQuery({
    queryKey: queryKeys.eventRegistrationConfig(slug),
    queryFn: async ({ signal }) => {
      if (!isApiMode) return null;
      const res = await publicApi.getEventRegistrationConfig(slug, { signal });
      return res.data;
    },
    enabled: Boolean(isApiMode && slug && enabled),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
}

export function useSubmitEventRegistration(slug) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body) => {
      if (!isApiMode) {
        throw new Error('Internal event registration is unavailable in static mode.');
      }
      const res = await publicApi.submitEventRegistration(slug, body);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.eventRegistrationConfig(slug) });
      queryClient.invalidateQueries({ queryKey: queryKeys.events() });
    },
  });
}
