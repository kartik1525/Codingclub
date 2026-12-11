import { createHash, randomBytes } from 'node:crypto';
import { Administrator } from '../models/administrator.js';
import { AdministratorSession } from '../models/administrator-session.js';

const IDLE_MS = 30 * 60 * 1000;
const ABSOLUTE_MS = 12 * 60 * 60 * 1000;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const liveAt = now => ({ revokedAt: null, idleExpiresAt: { $gt: now }, absoluteExpiresAt: { $gt: now } });

export async function issueSession(account, device) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const session = await AdministratorSession.create({
    administrator: account._id, tokenHash: tokenHash(token), authVersion: account.authVersion, lastActivityAt: now,
    idleExpiresAt: new Date(now.getTime() + IDLE_MS), absoluteExpiresAt: new Date(now.getTime() + ABSOLUTE_MS), device,
  });
  return { token, session };
}

export async function authenticateSession(token) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) return null;
  const now = new Date();
  const session = await AdministratorSession.findOne({ tokenHash: tokenHash(token), ...liveAt(now) }).select('+authVersion').lean();
  if (!session) return null;
  const account = await Administrator.findOne({ _id: session.administrator, authVersion: session.authVersion, status: 'active' })
    .select('+authVersion').lean();
  if (!account) return null;
  const expiresAt = new Date(Math.min(now.getTime() + IDLE_MS, session.absoluteExpiresAt.getTime()));
  const { matchedCount } = await AdministratorSession.updateOne({ _id: session._id, ...liveAt(new Date()) }, {
    $max: { lastActivityAt: now, idleExpiresAt: expiresAt },
  });
  if (!matchedCount) return null;
  return { account, session, token };
}

export async function revokeSessionByToken(token) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) return;
  await AdministratorSession.updateOne({ tokenHash: tokenHash(token), revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeOwnedSession(accountId, sessionId) {
  const now = new Date();
  const { matchedCount } = await AdministratorSession.updateOne({
    _id: sessionId, administrator: accountId, ...liveAt(now),
  }, { $set: { revokedAt: now } });
  return matchedCount > 0;
}

export async function revokeAllSessions(accountId, transaction) {
  const result = await AdministratorSession.updateMany(
    { administrator: accountId, revokedAt: null }, { $set: { revokedAt: new Date() } }, { session: transaction },
  );
  return result.modifiedCount;
}

export async function listSessions(accountId, authVersion, currentId) {
  const sessions = await AdministratorSession.find({ administrator: accountId, authVersion, ...liveAt(new Date()) })
    .select('createdAt lastActivityAt idleExpiresAt absoluteExpiresAt device').sort({ createdAt: -1, _id: -1 }).limit(50).lean();
  return sessions.map(session => ({
    id: String(session._id),
    current: String(session._id) === String(currentId),
    createdAt: session.createdAt,
    lastActivityAt: session.lastActivityAt,
    idleExpiresAt: session.idleExpiresAt,
    absoluteExpiresAt: session.absoluteExpiresAt,
    device: session.device ?? null,
  }));
}
