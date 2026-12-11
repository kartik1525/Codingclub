import { isMockMode } from '../lib/env.js';
import { adminFetch } from './http-client.js';

async function getMock() {
  const { mockCmsHandler } = await import('../mocks/mock-cms.js');
  return mockCmsHandler;
}

export const cmsApi = {
  async list(resource, params, { permissions, signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).list(resource, params, permissions);
    }
    return adminFetch(`/admin/${resource}`, { params, signal });
  },

  async get(resource, idOrPage, { permissions, signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).get(resource, idOrPage, permissions);
    }
    const path = resource === 'settings' ? '/admin/settings' : `/admin/${resource}/${encodeURIComponent(idOrPage)}`;
    const { data } = await adminFetch(path, { signal });
    return data;
  },

  async create(resource, body, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).create(resource, body, permissions, actorEmail);
    }
    const { data } = await adminFetch(`/admin/${resource}`, { method: 'POST', body });
    return data;
  },

  async update(resource, idOrPage, body, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).update(resource, idOrPage, body, permissions, actorEmail);
    }
    const path = resource === 'settings' ? '/admin/settings' : `/admin/${resource}/${encodeURIComponent(idOrPage)}`;
    const { data } = await adminFetch(path, { method: 'PATCH', body });
    return data;
  },

  async lifecycle(resource, idOrPage, act, body = {}, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).action(resource, idOrPage, act, body, permissions, actorEmail);
    }
    const path = resource === 'settings'
      ? `/admin/settings/${act}`
      : `/admin/${resource}/${encodeURIComponent(idOrPage)}/${act}`;
    const { data } = await adminFetch(path, { method: 'POST', body });
    return data;
  },

  async remove(resource, id, body = {}, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).remove(resource, id, permissions, actorEmail);
    }
    const { data } = await adminFetch(`/admin/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE', body });
    return data;
  },

  async listRevisions(resource, idOrPage, params, { signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).listRevisions(resource, idOrPage, params);
    }
    const path = resource === 'settings'
      ? '/admin/settings/revisions'
      : `/admin/${resource}/${encodeURIComponent(idOrPage)}/revisions`;
    return adminFetch(path, { params, signal });
  },

  async uploadMedia(files, fields, { permissions, actorEmail, signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).uploadMedia(files, fields, permissions, actorEmail);
    }
    const form = new FormData();
    if (files.length === 1) {
      form.append('file', files[0]);
    } else {
      files.forEach(f => form.append('files', f));
    }
    for (const [k, v] of Object.entries(fields ?? {})) {
      if (v !== undefined && v !== null && v !== '') form.append(k, String(v));
    }
    const endpoint = files.length === 1 ? '/admin/media/upload' : '/admin/media/upload/bulk';
    const { data } = await adminFetch(endpoint, { method: 'POST', body: form, signal, timeoutMs: 60_000 });
    return data;
  },

  async mediaAction(id, act, body = {}, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).mediaAction(id, act, body, permissions, actorEmail);
    }
    if (act === 'references') {
      const { data } = await adminFetch(`/admin/media/${encodeURIComponent(id)}/references`);
      return data;
    }
    const { data } = await adminFetch(`/admin/media/${encodeURIComponent(id)}/${act}`, { method: 'POST', body });
    return data;
  },

  async adminUserAction(id, act, body = {}, { permissions } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).adminUserAction(id, act, body, permissions);
    }
    if (act === 'transfer') {
      const { data } = await adminFetch('/admin/ownership/transfer', { method: 'POST', body });
      return data;
    }
    if (act === 'revoke-sessions') {
      const { data } = await adminFetch(`/admin/users/${encodeURIComponent(id)}/revoke-sessions`, { method: 'POST' });
      return data;
    }
    const { data } = await adminFetch(`/admin/users/${encodeURIComponent(id)}/${act}`, { method: 'PATCH', body });
    return data;
  },

  async getRecruitmentSummary({ permissions, signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).get('recruitment-summary', null, permissions);
    }
    const { data } = await adminFetch('/admin/recruitment/summary', { signal });
    return data;
  },

  async recruitmentDriveAction(id, act, body = {}, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).recruitmentDriveAction(id, act, body, permissions, actorEmail);
    }
    if (act === 'reviewers') {
      const { data } = await adminFetch(`/admin/recruitment-drives/${encodeURIComponent(id)}/reviewers`);
      return data;
    }
    if (act === 'assign-reviewer') {
      const { data } = await adminFetch(`/admin/recruitment-drives/${encodeURIComponent(id)}/reviewers`, { method: 'POST', body });
      return data;
    }
    if (act === 'remove-reviewer') {
      const { data } = await adminFetch(`/admin/recruitment-drives/${encodeURIComponent(id)}/reviewers/${encodeURIComponent(body.assignmentId)}`, { method: 'DELETE' });
      return data;
    }
    const { data } = await adminFetch(`/admin/recruitment-drives/${encodeURIComponent(id)}/${act}`, { method: 'POST', body });
    return data;
  },

  async recruitmentApplicationAction(id, act, body = {}, { permissions, actorId, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).recruitmentApplicationAction(id, act, body, permissions, actorId, actorEmail);
    }
    const { data } = await adminFetch(`/admin/recruitment-applications/${encodeURIComponent(id)}/${act}`, { method: 'POST', body });
    return data;
  },

  async assignVolunteerToEvent(volunteerId, body, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).assignVolunteerToEvent(volunteerId, body, permissions, actorEmail);
    }
    const { data } = await adminFetch(`/admin/volunteers/${encodeURIComponent(volunteerId)}/assign-event`, { method: 'POST', body });
    return data;
  },

  async exportRecruitmentCsv(resource, params = {}, { permissions } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).exportCsv ? (await getMock()).exportCsv(resource, permissions) : (await getMock()).exportRecruitmentCsv(resource, permissions);
    }
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'}/admin/${resource}/export${qs ? `?${qs}` : ''}`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.text();
  },

  async listEventRegistrations(eventId, params = {}, { permissions, actorId, signal } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).listEventRegistrations(eventId, params, permissions, actorId);
    }
    return adminFetch(`/admin/events/${encodeURIComponent(eventId)}/registrations`, { params, signal });
  },

  async transitionEventRegistrationStatus(regId, body, { permissions, actorId, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).transitionEventRegistrationStatus(regId, body, permissions, actorId, actorEmail);
    }
    const { data } = await adminFetch(`/admin/event-registrations/${encodeURIComponent(regId)}/status`, { method: 'POST', body });
    return data;
  },

  async modifyEventRegistrationTeam(regId, body, { permissions, actorId, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).modifyEventRegistrationTeam(regId, body, permissions, actorId, actorEmail);
    }
    const { data } = await adminFetch(`/admin/event-registrations/${encodeURIComponent(regId)}/team`, { method: 'PATCH', body });
    return data;
  },

  async eventOrganizerAction(eventId, act, body = {}, { permissions, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).eventOrganizerAction(eventId, act, body, permissions, actorEmail);
    }
    if (act === 'list') {
      const { data } = await adminFetch(`/admin/events/${encodeURIComponent(eventId)}/organizers`);
      return data;
    }
    if (act === 'assign') {
      const { data } = await adminFetch(`/admin/events/${encodeURIComponent(eventId)}/organizers`, { method: 'POST', body });
      return data;
    }
    const { data } = await adminFetch(`/admin/events/${encodeURIComponent(eventId)}/organizers/${encodeURIComponent(body.assignmentId)}`, { method: 'DELETE' });
    return data;
  },

  async exportEventRegistrationsCsv(eventId, params = {}, { permissions } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).exportEventRegistrationsCsv(eventId, permissions);
    }
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'}/admin/events/${encodeURIComponent(eventId)}/registrations/export${qs ? `?${qs}` : ''}`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.text();
  },

  async attendanceGet(eventId, kind, params = {}, { permissions, actorId } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).attendanceGet(eventId, kind, params, permissions, actorId);
    }
    if (kind === 'credentials') {
      const { data } = await adminFetch(`/admin/events/${encodeURIComponent(eventId)}/check-in-credentials`);
      return data;
    }
    if (kind === 'export') {
      const qs = new URLSearchParams(params).toString();
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'}/admin/events/${encodeURIComponent(eventId)}/attendance/export${qs ? `?${qs}` : ''}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to export attendance CSV');
      return res.text();
    }
    const res = await adminFetch(`/admin/events/${encodeURIComponent(eventId)}/attendance/${kind}`, { params });
    return kind === 'records' ? res : res.data;
  },

  async attendanceMutate(action, targetId, body = {}, { permissions, actorId, actorEmail } = {}) {
    if (import.meta.env.DEV && isMockMode) {
      return (await getMock()).attendanceMutate(action, targetId, body, permissions, actorId, actorEmail);
    }
    const map = {
      'create-session': [`/admin/events/${encodeURIComponent(targetId)}/attendance/sessions`, 'POST'],
      'update-session': [`/admin/attendance/sessions/${encodeURIComponent(targetId)}`, 'PATCH'],
      'check-in': [`/admin/attendance/sessions/${encodeURIComponent(targetId)}/check-in`, 'POST'],
      'check-out': [`/admin/attendance/sessions/${encodeURIComponent(targetId)}/check-out`, 'POST'],
      correct: [`/admin/attendance/records/${encodeURIComponent(targetId)}/correct`, 'POST'],
      'issue-credential': [`/admin/events/${encodeURIComponent(targetId)}/check-in-credentials`, 'POST'],
      'revoke-credential': [`/admin/check-in-credentials/${encodeURIComponent(targetId)}/revoke`, 'POST'],
      'rotate-credential': [`/admin/check-in-credentials/${encodeURIComponent(targetId)}/rotate`, 'POST'],
    };
    const [url, method] = map[action];
    const { data } = await adminFetch(url, { method, body });
    return data;
  },
};
