import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError, sendError } from '../utils/api-response.js';

const {
  MongoNetworkError, MongoNotConnectedError, MongoOperationTimeoutError,
  MongoServerClosedError, MongoServerSelectionError, MongoTopologyClosedError,
} = mongoose.mongo;

export function notFound(_req, res) {
  return sendError(res, 404, 'NOT_FOUND', 'API route not found.');
}

export function handleError(error, req, res, _next) {
  if (res.headersSent) {
    req.log.error('Request failed after response headers were sent');
    return res.destroy();
  }
  if (error instanceof ApiError) return sendError(res, error.status, error.code, error.message);
  if (error.type === 'entity.too.large') return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds the size limit.');
  if (error.type === 'entity.parse.failed') return sendError(res, 400, 'INVALID_JSON', 'Request body contains invalid JSON.');
  if (error.type === 'encoding.unsupported' || error.type === 'charset.unsupported') {
    return sendError(res, 415, 'UNSUPPORTED_ENCODING', 'Request body encoding is unsupported.');
  }
  if (error.type === 'request.size.invalid' || error.type === 'request.aborted') {
    return sendError(res, 400, 'INVALID_PAYLOAD', 'The request body could not be read.');
  }
  if (error instanceof mongoose.Error.CastError && error.kind === 'ObjectId') {
    return sendError(res, 400, 'INVALID_ID', 'A resource identifier is invalid.');
  }
  if (error instanceof ZodError || error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError ||
      error instanceof mongoose.Error.StrictModeError) {
    return sendError(res, 400, 'VALIDATION_ERROR', 'One or more fields are invalid.');
  }
  if (error instanceof mongoose.Error.VersionError) {
    return sendError(res, 409, 'CONFLICT', 'This record was modified by another administrator. Reload and try again.');
  }
  if (error.code === 11000) return sendError(res, 409, 'DUPLICATE_VALUE', 'A value that must be unique is already in use.');
  if (error instanceof mongoose.Error.MongooseServerSelectionError || error instanceof MongoNetworkError ||
    error instanceof MongoServerSelectionError || error instanceof MongoOperationTimeoutError ||
    error instanceof MongoNotConnectedError || error instanceof MongoServerClosedError || error instanceof MongoTopologyClosedError) {
    return sendError(res, 503, 'DATABASE_UNAVAILABLE', 'The database is temporarily unavailable.');
  }
  req.log.error('Unexpected request error');
  return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
}
