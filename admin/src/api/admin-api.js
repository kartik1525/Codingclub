import { isMockMode } from '../lib/env.js';
import { can } from '../lib/permissions.js';
import { adminFetch } from './http-client.js';

async function safeTotal(path, permission, permissions, params, signal) {
  if (!can(permissions, permission)) return null;
  try {
    const res = await adminFetch(path, { params: { page: 1, limit: 1, ...params }, signal });
    return res.pagination?.total ?? (Array.isArray(res.data) ? res.data.length : null);
  } catch {
    return null;
  }
}

export const adminApi = {
  async getDashboardSummary({ permissions = [], signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      const { mockAuthHandler } = await import('../mocks/mock-auth.js');
      return mockAuthHandler.getDashboardSummary();
    }

    const [
      events,
      galleries,
      projects,
      teamMembers,
      mediaAssets,
      pendingMedia,
      announcements,
      sessionRes,
    ] = await Promise.all([
      safeTotal('/admin/events', 'events:read', permissions, {}, signal),
      safeTotal('/admin/galleries', 'galleries:read', permissions, {}, signal),
      safeTotal('/admin/projects', 'projects:read', permissions, {}, signal),
      safeTotal('/admin/team-members', 'team:read', permissions, {}, signal),
      safeTotal('/admin/media', 'media:read', permissions, {}, signal),
      safeTotal('/admin/media', 'media:read', permissions, { verificationStatus: 'pending' }, signal),
      safeTotal('/admin/announcements', 'announcements:read', permissions, {}, signal),
      can(permissions, 'academic-sessions:read')
        ? adminFetch('/admin/academic-sessions', { params: { page: 1, limit: 1, isCurrent: 'true' }, signal }).catch(() => null)
        : Promise.resolve(null),
    ]);

    return {
      isSampleData: false,
      currentSession: sessionRes?.data?.[0] ?? null,
      counts: {
        events,
        galleries,
        projects,
        teamMembers,
        mediaAssets,
        pendingMedia,
        announcements,
        drafts: null,
        published: null,
      },
      recentActivity: [],
    };
  },
};
