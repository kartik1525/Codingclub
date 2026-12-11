import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, requirePermission, requireTrustedOrigin } from '../middleware/authentication.js';
import {
  changeAdministratorRole, changeAdministratorStatus, createAdministrator, listAdministrators, readAdministrator,
  revokeAdministratorSessions, transferOwnership,
} from '../services/administrators.js';
import { sendError, sendSuccess } from '../utils/api-response.js';
import { createAdminBody, objectId, roleBody, statusBody, transferBody, validateBody } from '../validators/auth.js';

const pageQuery = z.strictObject({
  limit: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)).default(20),
  cursor: objectId.optional(),
});

export function administratorRoutes(browserAuth, origins) {
  const router = Router();
  const mutation = [requireTrustedOrigin(origins), browserAuth.requireSessionCsrf, requirePermission('admins:manage')];
  router.use(requireAuth(browserAuth));
  router.get('/users', requirePermission('admins:read'), async (req, res) =>
    sendSuccess(res, await listAdministrators(pageQuery.parse(req.query))));
  router.get('/users/:id', requirePermission('admins:read'), async (req, res) =>
    sendSuccess(res, await readAdministrator(objectId.parse(req.params.id))));
  router.post('/users', ...mutation, validateBody(createAdminBody), async (req, res) =>
    sendSuccess(res, await createAdministrator(req.input, req.auth, req.id), 201));
  router.patch('/users/:id/role', ...mutation, validateBody(roleBody), async (req, res) =>
    sendSuccess(res, await changeAdministratorRole(objectId.parse(req.params.id), req.input.role, req.auth, req.id)));
  router.patch('/users/:id/status', ...mutation, validateBody(statusBody), async (req, res) =>
    sendSuccess(res, await changeAdministratorStatus(objectId.parse(req.params.id), req.input.status, req.auth, req.id)));
  router.post('/users/:id/revoke-sessions', ...mutation, async (req, res) =>
    sendSuccess(res, await revokeAdministratorSessions(objectId.parse(req.params.id), req.auth, req.id)));
  router.post('/ownership/transfer', requireTrustedOrigin(origins), browserAuth.requireSessionCsrf, requirePermission('ownership:transfer'),
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 5,
      identifier: 'ownership-confirmation',
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: req => String(req.auth.account._id),
      handler: (_req, res) => sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Try again shortly.'),
    }), validateBody(transferBody), async (req, res) =>
      sendSuccess(res, await transferOwnership(req.input.targetId, req.input.password, req.auth, req.id)));
  return router;
}
