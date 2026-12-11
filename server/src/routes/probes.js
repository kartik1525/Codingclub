import { Router } from 'express';
import { sendError, sendSuccess } from '../utils/api-response.js';

export function probeRoutes(isReady) {
  const router = Router();
  router.get('/health', (_req, res) => sendSuccess(res, { status: 'ok' }));
  router.get('/ready', async (_req, res) => {
    if (!(await isReady())) return sendError(res, 503, 'DATABASE_UNAVAILABLE', 'The database is temporarily unavailable.');
    return sendSuccess(res, { status: 'ready' });
  });
  return router;
}
