export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'VIEWER'];

const editorial = ['events', 'galleries', 'projects', 'technical-areas', 'pages', 'announcements', 'achievements'];
const read = [...editorial, 'media', 'team', 'academic-sessions', 'settings'].map(r => `${r}:read`);
const draft = [
  ...editorial.flatMap(r => ['create', 'update', 'submit-review'].map(a => `${r}:${a}`)),
  'media:upload', 'media:prepare', 'recruitment:read',
];
const recruitmentManage = [
  'recruitment:read', 'recruitment:manage', 'recruitment:publish', 'recruitment:assign-reviewers',
  'applications:read', 'applications:review', 'applications:shortlist', 'applications:interview',
  'applications:decide', 'applications:export',
  'volunteers:read', 'volunteers:manage', 'volunteers:assign',
  'event-volunteers:read', 'event-volunteers:manage',
  'event-registrations:read', 'event-registrations:manage', 'event-registrations:decide', 'event-registrations:export',
  'events:assign-organizers',
  'attendance:read', 'attendance:check-in', 'attendance:check-out', 'attendance:manage',
  'attendance:correct', 'attendance:export', 'attendance:manage-credentials',
];
const manageContent = [
  ...editorial.flatMap(r => ['publish', 'archive', 'delete'].map(a => `${r}:${a}`)),
  'media:update', 'media:verify', 'media:replace', 'media:archive', 'media:restore', 'media:delete',
  'team:manage', 'academic-sessions:manage', 'settings:update', 'audit:read',
  ...recruitmentManage,
];
const manageInstitution = ['admins:read', 'admins:manage', 'settings:manage', 'ownership:transfer'];

export const ROLE_GRANTS = {
  VIEWER: read,
  EDITOR: [...read, ...draft],
  ADMIN: [...read, ...draft, ...manageContent],
  SUPER_ADMIN: [...read, ...draft, ...manageContent, ...manageInstitution],
};

export function can(permissions, permission) {
  if (!permission) return true;
  return Array.isArray(permissions) && permissions.includes(permission);
}

export function canAny(permissions, list) {
  if (!list?.length) return true;
  return list.some(p => can(permissions, p));
}

export function canAll(permissions, list) {
  if (!list?.length) return true;
  return list.every(p => can(permissions, p));
}
