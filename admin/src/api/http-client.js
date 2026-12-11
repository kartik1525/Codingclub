import { API_BASE_URL } from '../lib/env.js';
import { AdminApiError, normalizeAdminError } from './api-errors.js';

let sessionCsrfToken = null;

export function setCsrfToken(token) {
  sessionCsrfToken = token || null;
}

export function clearCsrfToken() {
  sessionCsrfToken = null;
}

export function getCsrfToken() {
  return sessionCsrfToken;
}

function buildUrl(path, params) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalized}`, window.location.origin);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

export async function adminFetch(path, { method = 'GET', body, params, csrfToken, signal, timeoutMs = 12_000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), timeoutMs);

  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }

  const headers = { Accept: 'application/json' };
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const token = csrfToken ?? sessionCsrfToken;
    if (token) headers['X-CSRF-Token'] = token;
  }

  try {
    const response = await fetch(buildUrl(path, params), {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : (isFormData ? body : JSON.stringify(body)),
      signal: controller.signal,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      if (!response.ok) throw normalizeAdminError(response.status, null);
      throw new AdminApiError({ status: response.status, code: 'INVALID_JSON', message: 'Invalid server response.' });
    }

    if (!response.ok || payload?.success === false) {
      if (response.status === 401) clearCsrfToken();
      throw normalizeAdminError(response.status, payload);
    }

    return { data: payload.data, pagination: payload.pagination ?? null };
  } catch (error) {
    if (error instanceof AdminApiError) throw error;
    if (error?.name === 'AbortError' && signal?.aborted) throw error;
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new AdminApiError({ status: 0, code: 'REQUEST_TIMEOUT', message: 'The request timed out.' });
    }
    throw new AdminApiError({ status: 0, code: 'NETWORK_ERROR', message: 'Unable to reach the backend API.' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
