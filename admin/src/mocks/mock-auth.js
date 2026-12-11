import { AdminApiError } from '../api/api-errors.js';
import { ROLE_GRANTS } from '../lib/permissions.js';

const MOCK_USERS = [
  {
    id: 'mock-super-admin',
    fullName: 'Dev Super Admin',
    email: 'superadmin@bbs.dev',
    role: 'SUPER_ADMIN',
    status: 'active',
    mustChangePassword: false,
    lastLoginAt: '2026-12-10T18:30:00.000Z',
    createdAt: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'mock-admin',
    fullName: 'Dev Club Admin',
    email: 'admin@bbs.dev',
    role: 'ADMIN',
    status: 'active',
    mustChangePassword: false,
    lastLoginAt: '2026-12-10T16:10:00.000Z',
    createdAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'mock-editor',
    fullName: 'Dev Content Editor',
    email: 'editor@bbs.dev',
    role: 'EDITOR',
    status: 'active',
    mustChangePassword: false,
    lastLoginAt: '2026-12-09T12:00:00.000Z',
    createdAt: '2026-03-01T10:00:00.000Z',
  },
  {
    id: 'mock-viewer',
    fullName: 'Dev Read Viewer',
    email: 'viewer@bbs.dev',
    role: 'VIEWER',
    status: 'active',
    mustChangePassword: false,
    lastLoginAt: '2026-12-08T09:00:00.000Z',
    createdAt: '2026-03-10T10:00:00.000Z',
  },
  {
    id: 'mock-password-pending',
    fullName: 'New Admin (Password Required)',
    email: 'pending-password@bbs.dev',
    role: 'ADMIN',
    status: 'active',
    mustChangePassword: true,
    lastLoginAt: null,
    createdAt: '2026-12-11T08:00:00.000Z',
  },
  {
    id: 'mock-suspended',
    fullName: 'Suspended Account',
    email: 'suspended@bbs.dev',
    role: 'EDITOR',
    status: 'suspended',
    mustChangePassword: false,
    lastLoginAt: '2026-11-20T10:00:00.000Z',
    createdAt: '2026-04-01T10:00:00.000Z',
  },
];

export const MOCK_ACCOUNTS_HINT = MOCK_USERS.map(({ email, role, status, mustChangePassword }) => ({
  email,
  role,
  status,
  mustChangePassword,
}));

const STORAGE_KEY = 'bbs-admin-mock-session';
let mockSessions = [
  {
    id: '675900000000000000000101',
    current: true,
    device: 'Local Development Browser',
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
    lastUsedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
  },
  {
    id: '675900000000000000000102',
    current: false,
    device: 'Secondary Workstation (Sample)',
    createdAt: new Date(Date.now() - 86400_000).toISOString(),
    lastUsedAt: new Date(Date.now() - 7200_000).toISOString(),
    expiresAt: new Date(Date.now() + 6 * 86400_000).toISOString(),
  },
];

function readMockUser() {
  try {
    const email = sessionStorage.getItem(STORAGE_KEY);
    return MOCK_USERS.find(u => u.email === email) || null;
  } catch {
    return null;
  }
}

function buildIdentity(user) {
  return {
    administrator: { ...user, isOwner: user.role === 'SUPER_ADMIN' },
    permissions: user.mustChangePassword ? [] : (ROLE_GRANTS[user.role] ?? []),
    csrfToken: 'dev-mock-csrf-token',
  };
}

export const mockAuthHandler = {
  async login({ email, password }) {
    const normalized = String(email || '').trim().toLowerCase();
    const user = MOCK_USERS.find(u => u.email === normalized);
    if (!user || !password || password === 'invalid') {
      throw new AdminApiError({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }
    if (user.status !== 'active') {
      throw new AdminApiError({ status: 403, code: 'ACCOUNT_DISABLED', message: 'This administrator account is suspended or deactivated.' });
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, user.email);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
    return buildIdentity(user);
  },

  async getMe() {
    const user = readMockUser();
    if (!user) {
      throw new AdminApiError({ status: 401, code: 'AUTHENTICATION_REQUIRED', message: 'Sign in with a valid administrator session.' });
    }
    return buildIdentity(user);
  },

  async logout() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    return { signedOut: true };
  },

  async logoutAll() {
    mockSessions = mockSessions.filter(s => s.current);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    return { signedOut: true };
  },

  async changePassword({ currentPassword, newPassword }) {
    const user = readMockUser();
    if (!user) throw new AdminApiError({ status: 401, code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required.' });
    if (!currentPassword || currentPassword === 'wrong' || currentPassword === newPassword) {
      throw new AdminApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Verify your current password and choose a different new password.' });
    }
    user.mustChangePassword = false;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    return { changed: true, signInRequired: true };
  },

  async getSessions() {
    const user = readMockUser();
    if (!user) throw new AdminApiError({ status: 401, code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required.' });
    return { items: [...mockSessions] };
  },

  async revokeSession(sessionId) {
    const user = readMockUser();
    if (!user) throw new AdminApiError({ status: 401, code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required.' });
    mockSessions = mockSessions.filter(s => s.id !== sessionId);
    return { revoked: true };
  },

  async getDashboardSummary() {
    return {
      isSampleData: true,
      currentSession: { name: '2025–2026 (Sample)', slug: '2025-2026', isCurrent: true },
      counts: {
        events: 3,
        galleries: 2,
        projects: 2,
        teamMembers: 10,
        mediaAssets: 18,
        pendingMedia: 4,
        announcements: 1,
        drafts: 5,
        published: 14,
      },
      recentActivity: [
        { id: 'act-1', action: 'content.publish', resource: 'Events', summary: 'Sample published event entry', timestamp: '2026-12-10T14:20:00Z' },
        { id: 'act-2', action: 'media.upload', resource: 'Media', summary: 'Sample pending verification upload', timestamp: '2026-12-10T11:05:00Z' },
      ],
    };
  },
};
