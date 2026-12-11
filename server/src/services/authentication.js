import { Administrator } from '../models/administrator.js';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { ApiError } from '../utils/api-response.js';
import { adminTransaction } from './admin-transaction.js';
import { recordAudit } from './audit.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { issueSession, revokeAllSessions, revokeSessionByToken } from './sessions.js';

const invalidCredentials = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Credentials could not be verified.');

export async function login(input, previousToken, requestId) {
  const account = await Administrator.findOne({ email: input.email }).select('+passwordHash +authVersion');
  const verified = await verifyPassword(account?.passwordHash, input.password);
  if (!verified || account.status !== 'active') {
    await recordAudit({ action: AUDIT_ACTIONS.LOGIN, outcome: 'failed', requestId });
    throw invalidCredentials();
  }
  await revokeSessionByToken(previousToken);
  const issued = await issueSession(account, input.device);
  try {
    const latest = await Administrator.findOneAndUpdate({ _id: account._id, authVersion: account.authVersion, status: 'active' },
      { $set: { lastLoginAt: new Date() } }, { returnDocument: 'after' });
    if (!latest) {
      await recordAudit({ action: AUDIT_ACTIONS.LOGIN, outcome: 'failed', requestId });
      throw invalidCredentials();
    }
    await recordAudit({ action: AUDIT_ACTIONS.LOGIN, actor: account._id, targetId: account._id, requestId });
    return { ...issued, account: latest };
  } catch (error) {
    await revokeSessionByToken(issued.token).catch(() => {});
    throw error;
  }
}

export async function changePassword(auth, input, requestId) {
  const identity = { _id: auth.account._id, authVersion: auth.account.authVersion, status: 'active' };
  const account = await Administrator.findOne(identity).select('+passwordHash');
  if (!(await verifyPassword(account?.passwordHash, input.currentPassword))) {
    await recordAudit({ action: AUDIT_ACTIONS.CHANGE_PASSWORD, actor: auth.account._id, targetId: auth.account._id, outcome: 'failed', requestId });
    throw invalidCredentials();
  }
  const passwordHash = await hashPassword(input.newPassword);
  return adminTransaction(async session => {
    const { matchedCount } = await Administrator.updateOne(identity, {
      $set: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() }, $inc: { authVersion: 1 },
    }, { session, runValidators: true });
    if (!matchedCount) throw invalidCredentials();
    const sessionCount = await revokeAllSessions(auth.account._id, session);
    await recordAudit({ action: AUDIT_ACTIONS.CHANGE_PASSWORD, actor: auth.account._id, targetId: auth.account._id, summary: { sessionCount }, requestId }, session);
  });
}

export function invalidateAllSessions(auth, requestId) {
  return adminTransaction(async session => {
    const { matchedCount } = await Administrator.updateOne({ _id: auth.account._id, authVersion: auth.account.authVersion, status: 'active' },
      { $inc: { authVersion: 1 } }, { session });
    if (!matchedCount) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in with a valid administrator session.');
    const sessionCount = await revokeAllSessions(auth.account._id, session);
    await recordAudit({ action: AUDIT_ACTIONS.REVOKE_ALL, actor: auth.account._id, targetId: auth.account._id, summary: { sessionCount }, requestId }, session);
    return { revoked: sessionCount };
  });
}
