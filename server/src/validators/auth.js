import { z } from 'zod';
import { ACCOUNT_STATUSES, ROLES } from '../constants/permissions.js';
import { ApiError } from '../utils/api-response.js';

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const fullName = z.string().trim().min(1).max(150);
export const password = z.string().min(15).max(128);
const suppliedPassword = z.string().min(1).max(128);
export const objectId = z.string().regex(/^[a-f0-9]{24}$/i);
export const loginBody = z.strictObject({ email, password: suppliedPassword, device: z.string().trim().min(1).max(120).optional() });
export const passwordChangeBody = z.strictObject({ currentPassword: suppliedPassword, newPassword: password })
  .refine(body => body.currentPassword !== body.newPassword);
export const createAdminBody = z.strictObject({ fullName, email, role: z.enum(ROLES), teamMember: objectId.optional() });
export const roleBody = z.strictObject({ role: z.enum(ROLES) });
export const statusBody = z.strictObject({ status: z.enum(ACCOUNT_STATUSES) });
export const transferBody = z.strictObject({ targetId: objectId, password: suppliedPassword });

export function validateBody(schema) {
  return (req, _res, next) => {
    if (!req.is('application/json')) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use application/json for this request.');
    req.input = schema.parse(req.body);
    next();
  };
}
