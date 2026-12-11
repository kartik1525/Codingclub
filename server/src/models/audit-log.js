import mongoose from 'mongoose';
import { ACCOUNT_STATUSES, ROLES } from '../constants/permissions.js';
import { text } from '../validators/fields.js';
import { embedded, reference, schema } from './shared.js';

export const AUDIT_ACTIONS = {
  LOGIN: 'auth.login',
  LOGOUT: 'auth.logout',
  REVOKE_SESSION: 'auth.session.revoke',
  REVOKE_ALL: 'auth.sessions.revoke-all',
  CHANGE_PASSWORD: 'auth.password.change',
  ADMIN_CREATE: 'admins.create',
  ADMIN_ROLE: 'admins.role.change',
  ADMIN_STATUS: 'admins.status.change',
  ADMIN_REVOKE: 'admins.sessions.revoke',
  TRANSFER: 'ownership.transfer',
};

const auditSchema = schema({
  actor: { ...reference('Administrator'), immutable: true },
  action: { type: String, enum: Object.values(AUDIT_ACTIONS), required: true, immutable: true },
  targetType: { type: String, enum: ['administrator', 'session', 'ownership'], required: true, immutable: true },
  targetId: { ...text(100), immutable: true },
  summary: {
    type: embedded({
      beforeRole: { type: String, enum: ROLES },
      afterRole: { type: String, enum: ROLES },
      beforeStatus: { type: String, enum: ACCOUNT_STATUSES },
      afterStatus: { type: String, enum: ACCOUNT_STATUSES },
      sessionCount: { type: Number, min: 0 },
      bootstrap: Boolean,
      previousOwner: reference('Administrator'),
    }),
    default: undefined,
    immutable: true,
  },
  requestId: { ...text(36, true), match: /^[a-f0-9-]{36}$/, immutable: true },
  outcome: { type: String, enum: ['succeeded', 'failed'], required: true, immutable: true },
  purgeAt: { type: Date, default: null, immutable: true },
}, 'audit_logs', { timestamps: { createdAt: true, updatedAt: false } });

auditSchema.index({ actor: 1, createdAt: -1 });
auditSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
auditSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export const AuditLog = mongoose.model('AuditLog', auditSchema);
