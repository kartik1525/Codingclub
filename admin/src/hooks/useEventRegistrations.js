import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cmsApi } from '../api/cms-api.js';
import { useCurrentAdmin } from './useAuth.js';

export const eventRegKeys = {
  list: (eventId, params) => ['cms', 'event-registrations', eventId, params],
  organizers: (eventId) => ['cms', 'event-organizers', eventId],
};

export function useEventRegistrations(eventId, params = {}, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const actorId = auth?.administrator?._id;
  return useQuery({
    queryKey: eventRegKeys.list(eventId, params),
    queryFn: ({ signal }) => cmsApi.listEventRegistrations(eventId, params, { permissions, actorId, signal }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useEventOrganizers(eventId, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  return useQuery({
    queryKey: eventRegKeys.organizers(eventId),
    queryFn: () => cmsApi.eventOrganizerAction(eventId, 'list', {}, { permissions }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useEventRegistrationMutations(eventId) {
  const queryClient = useQueryClient();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const actorId = auth?.administrator?._id;
  const actorEmail = auth?.administrator?.email;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['cms', 'event-registrations', eventId] });
    queryClient.invalidateQueries({ queryKey: eventRegKeys.organizers(eventId) });
  };

  const transitionStatus = useMutation({
    mutationFn: ({ regId, status, reason }) =>
      cmsApi.transitionEventRegistrationStatus(regId, { status, reason }, { permissions, actorId, actorEmail }),
    onSuccess: invalidate,
  });

  const modifyTeam = useMutation({
    mutationFn: ({ regId, body }) =>
      cmsApi.modifyEventRegistrationTeam(regId, body, { permissions, actorId, actorEmail }),
    onSuccess: invalidate,
  });

  const organizerAction = useMutation({
    mutationFn: ({ action, body }) =>
      cmsApi.eventOrganizerAction(eventId, action, body, { permissions, actorEmail }),
    onSuccess: invalidate,
  });

  return { transitionStatus, modifyTeam, organizerAction };
}
