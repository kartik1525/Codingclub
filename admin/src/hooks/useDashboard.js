import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../api/admin-api.js';
import { adminQueryKeys } from '../lib/queryKeys.js';

export function useDashboardSummary(permissions, enabled = true) {
  return useQuery({
    queryKey: adminQueryKeys.dashboardSummary(),
    queryFn: ({ signal }) => adminApi.getDashboardSummary({ permissions, signal }),
    enabled: Boolean(enabled),
  });
}
