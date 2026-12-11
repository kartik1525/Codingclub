import { useMutation, useQuery } from '@tanstack/react-query';
import { publicApi } from '../../api/public-api.js';
import { CLUB_INFO } from '../../data/clubInfo.js';
import { isApiMode } from '../../data/providers/content-provider.js';
import { queryKeys } from '../../lib/queryKeys.js';

const STATIC_RECRUITMENT = {
  community: {
    whatsappUrl: CLUB_INFO.socials?.whatsapp ?? null,
    officialEmail: CLUB_INFO.socials?.email ?? null,
    noApplicationRequired: true,
  },
  drives: [],
  grouped: { coreTeam: [], permanentVolunteer: [], eventVolunteer: [] },
};

export function useRecruitmentOverviewQuery() {
  return useQuery({
    queryKey: queryKeys.recruitmentOverview(),
    queryFn: async ({ signal }) => {
      if (!isApiMode) return STATIC_RECRUITMENT;
      const res = await publicApi.getRecruitmentOverview({ signal });
      return res.data ?? STATIC_RECRUITMENT;
    },
    staleTime: 2 * 60_000,
    gcTime: 15 * 60_000,
  });
}

export function useSubmitRecruitmentApplication() {
  return useMutation({
    mutationFn: async ({ slug, body }) => {
      if (!isApiMode) {
        throw new Error('Online recruitment applications are currently unavailable in static mode.');
      }
      const res = await publicApi.submitRecruitmentApplication(slug, body);
      return res.data;
    },
  });
}
