import { QueryClient } from '@tanstack/react-query';
import { AdminApiError } from '../api/api-errors.js';

export const adminQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 15 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof AdminApiError && !error.isRetryable) return false;
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});
