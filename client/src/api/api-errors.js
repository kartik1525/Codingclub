export class ApiClientError extends Error {
  constructor({ status = 0, code = 'NETWORK_ERROR', message = 'Unable to load content right now.' }) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }

  get isNotFound() {
    return this.status === 404;
  }

  get isNetworkError() {
    return this.status === 0;
  }

  get isRetryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export function normalizeHttpError(status, payload) {
  const code = payload?.error?.code || `HTTP_${status}`;
  const defaultMessages = {
    400: 'The request parameters were invalid.',
    404: 'The requested content could not be found.',
    429: 'Too many requests. Please try again in a moment.',
    500: 'The content service encountered an unexpected error.',
    503: 'The content service is temporarily unavailable.',
  };
  const message = defaultMessages[status] || 'Unable to load content right now.';
  return new ApiClientError({ status, code, message });
}
