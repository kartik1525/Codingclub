import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/auth-api.js';
import { adminQueryKeys } from '../lib/queryKeys.js';

export function useCurrentAdmin() {
  return useQuery({
    queryKey: adminQueryKeys.me(),
    queryFn: ({ signal }) => authApi.getMe({ signal }),
    retry: false,
    staleTime: 60 * 1000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (credentials) => authApi.login(credentials),
    onSuccess: (identity) => {
      qc.clear();
      qc.setQueryData(adminQueryKeys.me(), identity);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      qc.clear();
    },
  });
}

export function useLogoutAll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logoutAll(),
    onSettled: () => {
      qc.clear();
    },
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => authApi.changePassword(payload),
    onSuccess: () => {
      qc.clear();
    },
  });
}

export function useSessions(enabled = true) {
  return useQuery({
    queryKey: adminQueryKeys.sessions(),
    queryFn: ({ signal }) => authApi.getSessions({ signal }),
    enabled,
  });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId) => authApi.revokeSession(sessionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminQueryKeys.sessions() });
    },
  });
}
