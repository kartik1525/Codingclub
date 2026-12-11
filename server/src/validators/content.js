import { z } from 'zod';
import { isCalendarDate, isDestination, isHttpsUrl, isTimezone } from './fields.js';
import { objectId } from './auth.js';

export { objectId };

export const slugSchema = z.string().trim().toLowerCase().min(1).max(100).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
export const safeText = (max) => z.string().trim().min(1).max(max);
export const optionalText = (max) => z.string().trim().max(max).nullable().optional().transform(v => (v === '' ? null : v));
export const httpsUrl = z.string().trim().max(2048).refine(isHttpsUrl, 'Use a valid HTTPS URL.');
export const destinationUrl = z.string().trim().max(2048).refine(isDestination, 'Use a valid HTTPS URL, site path, anchor, or mailto link.');
export const localDateSchema = z.string().trim().refine(isCalendarDate, 'Use YYYY-MM-DD calendar date format.');
export const timezoneSchema = z.string().trim().max(100).refine(isTimezone, 'Use a valid IANA timezone.');
export const isoDateSchema = z.coerce.date();

export const ctaSchema = z.strictObject({
  label: safeText(80),
  destination: destinationUrl,
});

export const seoSchema = z.strictObject({
  title: optionalText(80),
  description: optionalText(200),
  socialImage: objectId.nullable().optional(),
  noIndex: z.boolean().optional(),
});

export const versionBody = z.strictObject({
  version: z.number().int().min(0).optional(),
});

export const rollbackBody = z.strictObject({
  revisionId: objectId,
  version: z.number().int().min(0).optional(),
});

export const paginationQuery = z.object({
  page: z.string().regex(/^\d{1,5}$/).transform(Number).pipe(z.number().int().min(1).max(10_000)).default(1),
  limit: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)).default(20),
});

export function sanitizeSearchRegex(query) {
  return query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
