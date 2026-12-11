import { QueryClient } from '@tanstack/react-query';
import { ApiClientError } from '../api/api-errors.js';

export const STALE_TIMES = Object.freeze({
  home: 5 * 60 * 1000,
  events: 2 * 60 * 1000,
  galleries: 10 * 60 * 1000,
  projects: 10 * 60 * 1000,
  team: 15 * 60 * 1000,
  technicalAreas: 30 * 60 * 1000,
  about: 30 * 60 * 1000,
  siteSettings: 15 * 60 * 1000,
  announcements: 60 * 1000,
  achievements: 10 * 60 * 1000,
});

export const GC_TIMES = Object.freeze({
  short: 15 * 60 * 1000,
  medium: 30 * 60 * 1000,
  long: 60 * 60 * 1000,
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_TIMES.home,
      gcTime: GC_TIMES.medium,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: (failureCount, error) => {
        if (error instanceof ApiClientError && !error.isRetryable) return false;
        return failureCount < 2;
      },
    },
  },
});
