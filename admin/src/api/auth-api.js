import { isMockMode } from '../lib/env.js';
import { adminFetch, clearCsrfToken, setCsrfToken } from './http-client.js';

async function getMock() {
  const { mockAuthHandler } = await import('../mocks/mock-auth.js');
  return mockAuthHandler;
}

export const authApi = {
  async login({ email, password, device }) {
    if (import.meta.env.DEV && isMockMode) {
      const mock = await getMock();
      const res = await mock.login({ email, password, device });
      setCsrfToken(res.csrfToken);
      return res;
    }
    const { data: csrfData } = await adminFetch('/auth/csrf');
    const { data } = await adminFetch('/auth/login', {
      method: 'POST',
      csrfToken: csrfData.csrfToken,
      body: { email, password, ...(device ? { device } : {}) },
    });
    setCsrfToken(data.csrfToken);
    return data;
  },

  async getMe({ signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      const mock = await getMock();
      const res = await mock.getMe();
      setCsrfToken(res.csrfToken);
      return res;
    }
    const { data } = await adminFetch('/auth/me', { signal });
    setCsrfToken(data.csrfToken);
    return data;
  },

  async logout() {
    try {
      if (import.meta.env.DEV && isMockMode) {
        const mock = await getMock();
        return await mock.logout();
      }
      const { data } = await adminFetch('/auth/logout', { method: 'POST' });
      return data;
    } finally {
      clearCsrfToken();
    }
  },

  async logoutAll() {
    try {
      if (import.meta.env.DEV && isMockMode) {
        const mock = await getMock();
        return await mock.logoutAll();
      }
      const { data } = await adminFetch('/auth/logout-all', { method: 'POST' });
      return data;
    } finally {
      clearCsrfToken();
    }
  },

  async changePassword({ currentPassword, newPassword }) {
    if (import.meta.env.DEV && isMockMode) {
      const mock = await getMock();
      const res = await mock.changePassword({ currentPassword, newPassword });
      clearCsrfToken();
      return res;
    }
    const { data } = await adminFetch('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    });
    clearCsrfToken();
    return data;
  },

  async getSessions({ signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      const mock = await getMock();
      return mock.getSessions();
    }
    const { data } = await adminFetch('/auth/sessions', { signal });
    return data;
  },

  async revokeSession(sessionId) {
    if (import.meta.env.DEV && isMockMode) {
      const mock = await getMock();
      return mock.revokeSession(sessionId);
    }
    const { data } = await adminFetch(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
    return data;
  },
};
