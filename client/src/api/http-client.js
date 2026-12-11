import { ApiClientError, normalizeHttpError } from './api-errors.js';

const DEFAULT_BASE_URL = 'http://localhost:5000/api/v1';
const DEFAULT_TIMEOUT_MS = 10_000;

export function getApiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL;
  return String(raw).trim().replace(/\/+$/, '');
}

export function buildUrl(path, params) {
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${base}${normalizedPath}`, window?.location?.origin || 'http://localhost');
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export async function httpRequest(method, path, { params, body, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new DOMException('Request timeout', 'TimeoutError')), timeoutMs);

  const onExternalAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      signal: controller.signal,
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      if (!response.ok) throw normalizeHttpError(response.status, null);
      throw new ApiClientError({
        status: response.status,
        code: 'INVALID_JSON',
        message: 'Received an unexpected response from the server.',
      });
    }

    if (!response.ok || payload?.success === false) {
      throw normalizeHttpError(response.status, payload);
    }

    return {
      data: payload.data,
      pagination: payload.pagination ?? null,
    };
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    if (error?.name === 'AbortError' && signal?.aborted) throw error;
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new ApiClientError({
        status: 0,
        code: 'REQUEST_TIMEOUT',
        message: 'The request timed out. Please try again.',
      });
    }
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the content server. Check your connection and try again.',
    });
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export function httpGet(path, options) {
  return httpRequest('GET', path, options);
}

export function httpPost(path, body, options) {
  return httpRequest('POST', path, { ...options, body });
}
