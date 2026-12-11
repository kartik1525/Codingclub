import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cmsApi } from '../api/cms-api.js';
import { useCurrentAdmin } from './useAuth.js';

export const attendanceKeys = {
  summary: (eventId) => ['cms', 'attendance-summary', eventId],
  sessions: (eventId) => ['cms', 'attendance-sessions', eventId],
  eligible: (eventId, params) => ['cms', 'attendance-eligible', eventId, params],
  records: (eventId, params) => ['cms', 'attendance-records', eventId, params],
  credentials: (eventId) => ['cms', 'attendance-credentials', eventId],
};

export function useAttendanceSummary(eventId, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  return useQuery({
    queryKey: attendanceKeys.summary(eventId),
    queryFn: () => cmsApi.attendanceGet(eventId, 'summary', {}, { permissions: auth?.permissions, actorId: auth?.administrator?._id }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useAttendanceSessions(eventId, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  return useQuery({
    queryKey: attendanceKeys.sessions(eventId),
    queryFn: () => cmsApi.attendanceGet(eventId, 'sessions', {}, { permissions: auth?.permissions, actorId: auth?.administrator?._id }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useEligibleAttendees(eventId, params = {}, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  return useQuery({
    queryKey: attendanceKeys.eligible(eventId, params),
    queryFn: () => cmsApi.attendanceGet(eventId, 'eligible-attendees', params, { permissions: auth?.permissions, actorId: auth?.administrator?._id }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useAttendanceRecords(eventId, params = {}, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  return useQuery({
    queryKey: attendanceKeys.records(eventId, params),
    queryFn: () => cmsApi.attendanceGet(eventId, 'records', params, { permissions: auth?.permissions, actorId: auth?.administrator?._id }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useCheckInCredentials(eventId, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  return useQuery({
    queryKey: attendanceKeys.credentials(eventId),
    queryFn: () => cmsApi.attendanceGet(eventId, 'credentials', {}, { permissions: auth?.permissions, actorId: auth?.administrator?._id }),
    enabled: Boolean(auth && eventId && enabled),
  });
}

export function useAttendanceMutations(eventId) {
  const queryClient = useQueryClient();
  const { data: auth } = useCurrentAdmin();
  const ctx = { permissions: auth?.permissions ?? [], actorId: auth?.administrator?._id, actorEmail: auth?.administrator?.email };

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: attendanceKeys.summary(eventId) });
    queryClient.invalidateQueries({ queryKey: attendanceKeys.sessions(eventId) });
    queryClient.invalidateQueries({ queryKey: ['cms', 'attendance-records', eventId] });
    queryClient.invalidateQueries({ queryKey: attendanceKeys.credentials(eventId) });
  };

  return {
    createSession: useMutation({ mutationFn: (body) => cmsApi.attendanceMutate('create-session', eventId, body, ctx), onSuccess: invalidate }),
    updateSession: useMutation({ mutationFn: ({ sessionId, body }) => cmsApi.attendanceMutate('update-session', sessionId, body, ctx), onSuccess: invalidate }),
    checkIn: useMutation({ mutationFn: ({ sessionId, body }) => cmsApi.attendanceMutate('check-in', sessionId, body, ctx), onSuccess: invalidate }),
    checkOut: useMutation({ mutationFn: ({ sessionId, body }) => cmsApi.attendanceMutate('check-out', sessionId, body, ctx), onSuccess: invalidate }),
    correctRecord: useMutation({ mutationFn: ({ recordId, body }) => cmsApi.attendanceMutate('correct', recordId, body, ctx), onSuccess: invalidate }),
    issueCredential: useMutation({ mutationFn: (body) => cmsApi.attendanceMutate('issue-credential', eventId, body, ctx), onSuccess: invalidate }),
    revokeCredential: useMutation({ mutationFn: ({ credentialId, body }) => cmsApi.attendanceMutate('revoke-credential', credentialId, body, ctx), onSuccess: invalidate }),
    rotateCredential: useMutation({ mutationFn: (credentialId) => cmsApi.attendanceMutate('rotate-credential', credentialId, {}, ctx), onSuccess: invalidate }),
  };
}
