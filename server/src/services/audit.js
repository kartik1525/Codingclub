import { AUDIT_ACTIONS, AuditLog } from '../models/audit-log.js';

const AUTH_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const expiringActions = new Set([AUDIT_ACTIONS.LOGIN, AUDIT_ACTIONS.LOGOUT, AUDIT_ACTIONS.REVOKE_SESSION, AUDIT_ACTIONS.REVOKE_ALL]);

export function recordAudit({ action, actor, targetType = 'administrator', targetId, requestId, outcome = 'succeeded', summary }, session) {
  const entry = new AuditLog({
    action, actor, targetType, targetId: targetId == null ? undefined : String(targetId), requestId, outcome, summary,
    purgeAt: expiringActions.has(action) ? new Date(Date.now() + AUTH_RETENTION_MS) : null,
  });
  return entry.save({ session });
}
