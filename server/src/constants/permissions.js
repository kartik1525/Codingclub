export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'VIEWER'];
export const ACCOUNT_STATUSES = ['active', 'suspended', 'deactivated'];

const editorial = ['events', 'galleries', 'projects', 'technical-areas', 'pages', 'announcements', 'achievements'];
const read = [...editorial, 'media', 'team', 'academic-sessions', 'settings'].map(resource => `${resource}:read`);
const draft = [
  ...editorial.flatMap(resource => ['create', 'update', 'submit-review'].map(action => `${resource}:${action}`)),
  'media:upload', 'media:prepare',
];
const manageContent = [
  ...editorial.flatMap(resource => ['publish', 'archive'].map(action => `${resource}:${action}`)),
  'media:update', 'media:delete', 'team:manage', 'academic-sessions:manage', 'settings:update', 'audit:read',
];
const manageInstitution = ['admins:read', 'admins:manage', 'settings:manage', 'ownership:transfer'];

export const PERMISSIONS = Object.freeze([...read, ...draft, ...manageContent, ...manageInstitution]);

const grants = {
  VIEWER: new Set(read),
  EDITOR: new Set([...read, ...draft]),
  ADMIN: new Set([...read, ...draft, ...manageContent]),
  SUPER_ADMIN: new Set(PERMISSIONS),
};

export function hasPermission(role, permission) {
  return Object.hasOwn(grants, role) && grants[role].has(permission);
}

export function permissionsFor(role) {
  return Object.hasOwn(grants, role) ? [...grants[role]] : [];
}
