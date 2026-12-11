import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cmsApi } from '../api/cms-api.js';
import { useCurrentAdmin } from './useAuth.js';
import { cmsKeys } from './useCmsResource.js';

export const recruitmentKeys = {
  summary: () => ['cms', 'recruitment-summary'],
  reviewers: (driveId) => ['cms', 'recruitment-drives', driveId, 'reviewers'],
};

export function useRecruitmentSummary() {
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  return useQuery({
    queryKey: recruitmentKeys.summary(),
    queryFn: ({ signal }) => cmsApi.getRecruitmentSummary({ permissions, signal }),
    enabled: Boolean(auth),
  });
}

export function useDriveReviewers(driveId, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  return useQuery({
    queryKey: recruitmentKeys.reviewers(driveId),
    queryFn: () => cmsApi.recruitmentDriveAction(driveId, 'reviewers', {}, { permissions }),
    enabled: Boolean(auth) && Boolean(driveId) && enabled,
  });
}

export function useRecruitmentMutations() {
  const queryClient = useQueryClient();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const actorId = auth?.administrator?._id;
  const actorEmail = auth?.administrator?.email;

  const invalidateRecruitment = () => {
    queryClient.invalidateQueries({ queryKey: ['cms', 'recruitment-drives'] });
    queryClient.invalidateQueries({ queryKey: ['cms', 'recruitment-applications'] });
    queryClient.invalidateQueries({ queryKey: ['cms', 'volunteers'] });
    queryClient.invalidateQueries({ queryKey: ['cms', 'event-volunteers'] });
    queryClient.invalidateQueries({ queryKey: recruitmentKeys.summary() });
  };

  const driveAction = useMutation({
    mutationFn: ({ id, action, body }) => cmsApi.recruitmentDriveAction(id, action, body, { permissions, actorEmail }),
    onSuccess: (_data, { id }) => {
      invalidateRecruitment();
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.reviewers(id) });
    },
  });

  const applicationAction = useMutation({
    mutationFn: ({ id, action, body }) => cmsApi.recruitmentApplicationAction(id, action, body, { permissions, actorId, actorEmail }),
    onSuccess: (_data, { id }) => {
      invalidateRecruitment();
      queryClient.invalidateQueries({ queryKey: cmsKeys.detail('recruitment-applications', id) });
    },
  });

  const assignVolunteerToEvent = useMutation({
    mutationFn: ({ volunteerId, body }) => cmsApi.assignVolunteerToEvent(volunteerId, body, { permissions, actorEmail }),
    onSuccess: (_data, { volunteerId }) => {
      invalidateRecruitment();
      queryClient.invalidateQueries({ queryKey: cmsKeys.detail('volunteers', volunteerId) });
    },
  });

  return { driveAction, applicationAction, assignVolunteerToEvent };
}
