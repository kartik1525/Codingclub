import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { parse } from 'cookie';
import { hasPermission } from '../constants/permissions.js';
import { authenticateSession } from '../services/sessions.js';
import { ApiError } from '../utils/api-response.js';

const LOGIN_CSRF_MS = 10 * 60 * 1000;

export function requireTrustedOrigin(origins) {
  return (req, _res, next) => {
    if (!origins.includes(req.get('Origin'))) throw new ApiError(403, 'ORIGIN_NOT_ALLOWED', 'A trusted administrator origin is required.');
    next();
  };
}

function equals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  const first = Buffer.from(a);
  const second = Buffer.from(b);
  return first.length === second.length && timingSafeEqual(first, second);
}

function readCookie(req, name) {
  const header = req.get('Cookie') ?? '';
  if (header.split(';').filter(segment => segment.trimStart().startsWith(`${name}=`)).length !== 1) return undefined;
  return parse(header)[name];
}

export function createBrowserAuth({ secret, secure }) {
  const prefix = secure ? '__Secure-' : '';
  const sessionCookie = `${prefix}bbs_admin_session`;
  const loginCookie = `${prefix}bbs_admin_login_csrf`;
  const cookieOptions = { httpOnly: true, secure, sameSite: 'strict', path: '/api/v1' };
  const sign = (context, value) => createHmac('sha256', secret).update(context).update('\0').update(value).digest('base64url');
  const csrfFor = sessionToken => sign('session-csrf-v1', sessionToken);

  return {
    readSession: req => readCookie(req, sessionCookie),
    setSession(res, token, expires) {
      res.cookie(sessionCookie, token, { ...cookieOptions, expires });
      res.clearCookie(loginCookie, cookieOptions);
    },
    clearSession: res => res.clearCookie(sessionCookie, cookieOptions),
    csrfFor,
    openLoginChallenge(res) {
      const expires = new Date(Date.now() + LOGIN_CSRF_MS);
      const payload = `${randomBytes(32).toString('base64url')}.${expires.getTime()}`;
      const token = `${payload}.${sign('login-csrf-v1', payload)}`;
      res.cookie(loginCookie, token, { ...cookieOptions, expires });
      return token;
    },
    requireLoginCsrf(req, _res, next) {
      const header = req.get('X-CSRF-Token');
      const cookie = readCookie(req, loginCookie);
      const matched = typeof header === 'string' && /^([A-Za-z0-9_-]{43})\.(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(header);
      if (!matched || !equals(header, cookie) || Number(matched[2]) <= Date.now() ||
          !equals(matched[3], sign('login-csrf-v1', `${matched[1]}.${matched[2]}`))) {
        throw new ApiError(403, 'INVALID_CSRF_TOKEN', 'A valid CSRF token is required.');
      }
      next();
    },
    requireSessionCsrf(req, _res, next) {
      if (!equals(req.get('X-CSRF-Token'), csrfFor(req.auth.token))) {
        throw new ApiError(403, 'INVALID_CSRF_TOKEN', 'A valid CSRF token is required.');
      }
      next();
    },
  };
}

export function requireAuth(browserAuth) {
  return async (req, _res, next) => {
    req.auth = await authenticateSession(browserAuth.readSession(req));
    if (!req.auth) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in with a valid administrator session.');
    next();
  };
}

export function requirePasswordReady(req, _res, next) {
  if (req.auth?.account.mustChangePassword) throw new ApiError(403, 'PASSWORD_CHANGE_REQUIRED', 'Change your password before continuing.');
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.auth) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Administrator authentication is required.');
    if (!roles.includes(req.auth.account.role)) throw new ApiError(403, 'FORBIDDEN', 'You do not have the required administrator role.');
    requirePasswordReady(req, _res, next);
  };
}

export function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.auth) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Administrator authentication is required.');
    if (!hasPermission(req.auth.account.role, permission)) throw new ApiError(403, 'FORBIDDEN', 'You do not have permission for this operation.');
    requirePasswordReady(req, _res, next);
  };
}
