import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cmsApi } from '../api/cms-api.js';
import { adminQueryKeys } from '../lib/queryKeys.js';
import { useCurrentAdmin } from './useAuth.js';

export const cmsKeys = {
  list: (resource, params = {}) => ['cms', resource, 'list', params],
  detail: (resource, id) => ['cms', resource, 'detail', id],
  revisions: (resource, id) => ['cms', resource, 'revisions', id],
  mediaRefs: (id) => ['cms', 'media', 'references', id],
};

export function useCmsList(resource, params = {}, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  return useQuery({
    queryKey: cmsKeys.list(resource, params),
    queryFn: ({ signal }) => cmsApi.list(resource, params, { permissions, signal }),
    enabled: Boolean(enabled) && Boolean(auth?.administrator),
  });
}

export function useCmsDetail(resource, idOrPage, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  return useQuery({
    queryKey: cmsKeys.detail(resource, idOrPage),
    queryFn: ({ signal }) => cmsApi.get(resource, idOrPage, { permissions, signal }),
    enabled: Boolean(enabled) && Boolean(idOrPage) && Boolean(auth?.administrator),
  });
}

export function useCmsRevisions(resource, idOrPage, enabled = true) {
  const { data: auth } = useCurrentAdmin();
  return useQuery({
    queryKey: cmsKeys.revisions(resource, idOrPage),
    queryFn: ({ signal }) => cmsApi.listRevisions(resource, idOrPage, { page: 1, limit: 50 }, { signal }),
    enabled: Boolean(enabled) && Boolean(idOrPage) && Boolean(auth?.administrator),
  });
}

export function useCmsMutations(resource) {
  const qc = useQueryClient();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const actorEmail = auth?.administrator?.email;

  const invalidate = (idOrPage) => {
    qc.invalidateQueries({ queryKey: ['cms', resource, 'list'] });
    if (idOrPage) {
      qc.invalidateQueries({ queryKey: cmsKeys.detail(resource, idOrPage) });
      qc.invalidateQueries({ queryKey: cmsKeys.revisions(resource, idOrPage) });
    }
    qc.invalidateQueries({ queryKey: adminQueryKeys.dashboardSummary() });
  };

  const create = useMutation({
    mutationFn: (body) => cmsApi.create(resource, body, { permissions, actorEmail }),
    onSuccess: () => invalidate(),
  });

  const update = useMutation({
    mutationFn: ({ id, body }) => cmsApi.update(resource, id, body, { permissions, actorEmail }),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });

  const lifecycle = useMutation({
    mutationFn: ({ id, act, body }) => cmsApi.lifecycle(resource, id, act, body, { permissions, actorEmail }),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });

  const remove = useMutation({
    mutationFn: ({ id, body }) => cmsApi.remove(resource, id, body, { permissions, actorEmail }),
    onSuccess: (_data, vars) => invalidate(vars.id),
  });

  return { create, update, lifecycle, remove };
}
