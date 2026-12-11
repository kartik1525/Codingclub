import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { createBrowserAuth } from './middleware/authentication.js';
import { handleError, notFound } from './middleware/errors.js';
import { requestContext } from './middleware/request-context.js';
import { probeRoutes } from './routes/probes.js';
import { authRoutes } from './routes/auth.js';
import { administratorRoutes } from './routes/administrators.js';
import { adminContentRoutes } from './routes/admin/index.js';
import { publicRoutes } from './routes/public.js';
import { ApiError, sendError } from './utils/api-response.js';

export function createApp({
  clientOrigins,
  adminOrigins,
  csrfSecret,
  secureCookies,
  isReady,
  logger,
  cloudinary = null,
  mediaLimits = { maxImageSizeMb: 10, maxBatchFiles: 20 },
  nodeEnv = 'development',
}) {
  const browserAuth = createBrowserAuth({ secret: csrfSecret, secure: secureCookies });
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.use(requestContext(logger));
  app.use(helmet());
  app.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  function crossOrigin(origins, admin) {
    return cors({
      origin(origin, callback) {
        if (origin && !origins.includes(origin)) return callback(new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'This origin is not allowed.'));
        return callback(null, Boolean(origin));
      },
      credentials: admin,
      methods: admin ? ['GET', 'HEAD', 'OPTIONS', 'POST', 'PATCH', 'DELETE'] : ['GET', 'HEAD', 'OPTIONS'],
      allowedHeaders: admin ? ['Content-Type', 'X-CSRF-Token'] : ['Content-Type'],
      exposedHeaders: ['X-Request-Id'],
    });
  }
  const publicCors = crossOrigin(clientOrigins, false);
  const adminCors = crossOrigin(adminOrigins, true);
  app.use((req, res, next) => (/^\/api\/v1\/(auth|admin)(\/|$)/i.test(req.path) ? adminCors : publicCors)(req, res, next));
  app.use('/api/v1', rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: req => req.method === 'GET' && /^\/health\/?$/i.test(req.path),
    handler: (_req, res) => sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Try again shortly.'),
  }));
  const authLimiter = rateLimit({
    windowMs: 60_000, limit: 60, identifier: 'admin-api', standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, 'RATE_LIMITED', 'Too many requests. Try again shortly.'),
  });
  const authJson = express.json({ limit: '16kb', inflate: false });
  const contentJson = express.json({ limit: '256kb', inflate: false });
  app.use('/api/v1/auth', authLimiter, authJson, authRoutes(browserAuth, adminOrigins));
  app.use('/api/v1/admin', authLimiter, authJson, administratorRoutes(browserAuth, adminOrigins));
  app.use('/api/v1/admin', authLimiter, contentJson, adminContentRoutes(browserAuth, adminOrigins, { cloudinary, mediaLimits, nodeEnv }));
  app.use('/api/v1/public', publicRoutes());
  app.use('/api/v1', express.json({ limit: '100kb' }), probeRoutes(isReady));
  app.use(notFound);
  app.use(handleError);
  return app;
}
