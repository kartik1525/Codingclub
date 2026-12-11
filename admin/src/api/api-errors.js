export class AdminApiError extends Error {
  constructor({ status = 0, code = 'NETWORK_ERROR', message = 'Request failed.' }) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isForbidden() {
    return this.status === 403;
  }

  get isConflict() {
    return this.status === 409;
  }

  get isRetryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

const DEFAULT_MESSAGES = {
  400: 'One or more fields are invalid.',
  401: 'Your administrator session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  409: 'This record was modified concurrently. Reload and try again.',
  429: 'Too many requests. Please wait a moment before trying again.',
  500: 'The server encountered an unexpected error.',
  503: 'The service is temporarily unavailable.',
};

export function normalizeAdminError(status, payload) {
  const code = payload?.error?.code || `HTTP_${status}`;
  const message = payload?.error?.message || DEFAULT_MESSAGES[status] || 'Request failed.';
  return new AdminApiError({ status, code, message });
}
