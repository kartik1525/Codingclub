import { createHash } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { permissionsFor } from '../constants/permissions.js';
import { requireAuth, requirePasswordReady, requireTrustedOrigin } from '../middleware/authentication.js';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { getOwnerId, publicAdministrator } from '../services/administrators.js';
import { recordAudit } from '../services/audit.js';
import { changePassword, invalidateAllSessions, login } from '../services/authentication.js';
import { listSessions, revokeOwnedSession } from '../services/sessions.js';
import { ApiError, sendError, sendSuccess } from '../utils/api-response.js';
import { loginBody, objectId, passwordChangeBody, validateBody } from '../validators/auth.js';

const limited = (_req, res) => sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Try again shortly.');
const loginWindow = { windowMs: 15 * 60 * 1000, standardHeaders: 'draft-8', legacyHeaders: false, handler: limited };

export function authRoutes(browserAuth, origins) {
  const router = Router();
  const authenticate = requireAuth(browserAuth);
  const trusted = requireTrustedOrigin(origins);
  const csrf = browserAuth.requireSessionCsrf;
  const loginByIp = rateLimit({ ...loginWindow, identifier: 'login-ip', limit: 30 });
  const loginByEmail = rateLimit({
    ...loginWindow, identifier: 'login-account', limit: 10,
    keyGenerator: req => createHash('sha256').update(req.input.email).digest('hex'),
    skipSuccessfulRequests: true,
  });

  async function identity(account, token) {
    return {
      administrator: publicAdministrator(account, await getOwnerId()),
      permissions: account.mustChangePassword ? [] : permissionsFor(account.role),
      csrfToken: browserAuth.csrfFor(token),
    };
  }

  router.get('/csrf', (_req, res) => sendSuccess(res, { csrfToken: browserAuth.openLoginChallenge(res) }));
  router.post('/login', trusted, loginByIp, browserAuth.requireLoginCsrf, validateBody(loginBody), loginByEmail, async (req, res) => {
    const { account, token, session } = await login(req.input, browserAuth.readSession(req), req.id);
    const response = await identity(account, token);
    browserAuth.setSession(res, token, session.absoluteExpiresAt);
    return sendSuccess(res, response);
  });
  router.get('/me', authenticate, async (req, res) => sendSuccess(res, await identity(req.auth.account, req.auth.token)));
  router.post('/logout', trusted, authenticate, csrf, async (req, res) => {
    await revokeOwnedSession(req.auth.account._id, req.auth.session._id);
    browserAuth.clearSession(res);
    await recordAudit({
      action: AUDIT_ACTIONS.LOGOUT, actor: req.auth.account._id, targetType: 'session', targetId: req.auth.session._id, requestId: req.id,
    });
    return sendSuccess(res, { signedOut: true });
  });
  router.post('/logout-all', trusted, authenticate, csrf, async (req, res) => {
    const result = await invalidateAllSessions(req.auth, req.id);
    browserAuth.clearSession(res);
    return sendSuccess(res, result);
  });
  router.post('/change-password', trusted, authenticate, csrf, rateLimit({
    ...loginWindow, identifier: 'password-change', limit: 10,
    keyGenerator: req => String(req.auth.account._id),
  }), validateBody(passwordChangeBody), async (req, res) => {
    await changePassword(req.auth, req.input, req.id);
    browserAuth.clearSession(res);
    return sendSuccess(res, { changed: true, signInRequired: true });
  });
  router.get('/sessions', authenticate, requirePasswordReady, async (req, res) => {
    const { account, session } = req.auth;
    return sendSuccess(res, { items: await listSessions(account._id, account.authVersion, session._id) });
  });
  router.delete('/sessions/:sessionId', trusted, authenticate, csrf, requirePasswordReady, async (req, res) => {
    const id = objectId.parse(req.params.sessionId);
    if (!(await revokeOwnedSession(req.auth.account._id, id))) throw new ApiError(404, 'SESSION_NOT_FOUND', 'Session not found.');
    if (String(req.auth.session._id) === id.toLowerCase()) browserAuth.clearSession(res);
    await recordAudit({ action: AUDIT_ACTIONS.REVOKE_SESSION, actor: req.auth.account._id, targetType: 'session', targetId: id, requestId: req.id });
    return sendSuccess(res, { revoked: true });
  });
  return router;
}
