export function sendSuccess(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

export function sendPaginated(res, data, pagination, status = 200) {
  return res.status(status).json({ success: true, data, pagination });
}

export function sendError(res, status, code, message) {
  return res.status(status).json({ success: false, error: { code, message } });
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
