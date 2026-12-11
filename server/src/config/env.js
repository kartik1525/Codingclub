import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const MONGODB_URI = /^mongodb(?:\+srv)?:\/\/[^/?#\s]+\/([a-z0-9_-]+)(?:\?[^#\s]*)?$/i;
const systemDatabases = new Set(['admin', 'config', 'local']);

function parseOrigins(value) {
  const origins = value.split(',').map(origin => origin.trim());
  if (origins.length > 20) return null;
  try {
    const parsed = origins.map(origin => {
      const url = new URL(origin);
      if (!/^https?:\/\//i.test(origin) || !['https:', 'http:'].includes(url.protocol) ||
          url.username || url.password || /[\\\s?#*]/.test(origin) || url.pathname !== '/') throw new Error();
      return url.origin;
    });
    return [...new Set(parsed)];
  } catch {
    return null;
  }
}

const originList = z.string().max(2048).transform((value, context) => {
  const origins = parseOrigins(value);
  if (origins) return origins;
  context.addIssue({ code: 'custom', message: 'Use a comma-separated list of HTTP origins.' });
  return z.NEVER;
});

const environment = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(65_535)).default(5000),
  MONGODB_URI: z.string().max(4096).refine(value => {
    const database = value.match(MONGODB_URI)?.[1];
    return database && database.length <= 63 && !systemDatabases.has(database.toLowerCase());
  }),
  CLIENT_ORIGIN: originList,
  ADMIN_ORIGIN: originList.optional(),
  AUTH_CSRF_SECRET: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/).optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CLOUDINARY_CLOUD_NAME: z.string().trim().max(128).optional(),
  CLOUDINARY_API_KEY: z.string().trim().max(128).optional(),
  CLOUDINARY_API_SECRET: z.string().trim().max(256).optional(),
  CLOUDINARY_ROOT_FOLDER: z.string().trim().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/i).default('bbs-coding-club'),
  MEDIA_MAX_IMAGE_SIZE_MB: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(50)).default(10),
  MEDIA_MAX_BATCH_FILES: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(50)).default(20),
});

export function readEnvironment(values = process.env, { requireAuth = false } = {}) {
  const input = { ...values };
  for (const key of ['AUTH_CSRF_SECRET', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
    if (input[key] === '') delete input[key];
  }
  if (input.NODE_ENV !== 'production') {
    input.CLIENT_ORIGIN ??= 'http://localhost:5173';
    input.ADMIN_ORIGIN ??= 'http://localhost:5174';
  }
  const result = environment.safeParse(input);
  if (!result.success) {
    const keys = [...new Set(result.error.issues.map(issue => issue.path[0]))];
    throw new Error(`Invalid or missing environment settings: ${keys.join(', ')}. Review server/.env.example.`);
  }
  if (requireAuth && !result.data.AUTH_CSRF_SECRET) throw new Error('Missing AUTH_CSRF_SECRET. Review server/.env.example.');
  if (requireAuth && (!result.data.ADMIN_ORIGIN || (result.data.NODE_ENV === 'production' &&
      result.data.ADMIN_ORIGIN.some(origin => !origin.startsWith('https://'))))) {
    throw new Error('Set ADMIN_ORIGIN to the administrator frontend origin. Production requires HTTPS.');
  }
  return {
    nodeEnv: result.data.NODE_ENV,
    port: result.data.PORT,
    mongoUri: result.data.MONGODB_URI,
    clientOrigins: result.data.CLIENT_ORIGIN,
    adminOrigins: result.data.ADMIN_ORIGIN ?? [],
    csrfSecret: result.data.AUTH_CSRF_SECRET,
    logLevel: result.data.LOG_LEVEL,
    cloudinary: {
      cloudName: result.data.CLOUDINARY_CLOUD_NAME || null,
      apiKey: result.data.CLOUDINARY_API_KEY || null,
      apiSecret: result.data.CLOUDINARY_API_SECRET || null,
      rootFolder: result.data.CLOUDINARY_ROOT_FOLDER,
    },
    mediaLimits: {
      maxImageSizeMb: result.data.MEDIA_MAX_IMAGE_SIZE_MB,
      maxBatchFiles: result.data.MEDIA_MAX_BATCH_FILES,
    },
  };
}

export function loadEnvironment(options) {
  const file = fileURLToPath(new URL('../../.env', import.meta.url));
  const { error } = dotenv.config({ path: file, quiet: true });
  if (error && error.code !== 'ENOENT') throw new Error('Unable to load server/.env.');
  return readEnvironment(process.env, options);
}
