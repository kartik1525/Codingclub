import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Event } from '../models/event.js';
import { EVENT_REG_TYPES } from '../models/event-registration.js';
import { SITE_SETTINGS_ID, SiteSettings } from '../models/site-settings.js';
import {
  deriveEventRegistrationAvailability,
  submitInternalEventRegistration,
} from '../services/event-registration.js';
import { ApiError, sendSuccess } from '../utils/api-response.js';
import { optionalText, safeText, slugSchema } from '../validators/content.js';

const regLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many registration requests. Please try again later.' } },
});

const participantInput = z.strictObject({
  fullName: safeText(140),
  email: z.string().trim().email().max(180),
  phone: optionalText(24),
  institution: optionalText(180),
  rollNumber: optionalText(60),
  course: optionalText(100),
  branch: optionalText(100),
  academicYear: optionalText(40),
  isLeader: z.boolean().optional(),
  customAnswers: z.record(z.string().max(80), z.unknown()).optional(),
});

const submitRegistrationBody = z.strictObject({
  registrationType: z.enum(EVENT_REG_TYPES),
  teamName: optionalText(140),
  participants: z.array(participantInput).min(1).max(20),
  teamCustomAnswers: z.record(z.string().max(80), z.unknown()).optional(),
  consentAcknowledged: z.literal(true, { errorMap: () => ({ message: 'Privacy consent acknowledgment is required.' }) }),
});

export function publicEventRegistrationRoutes() {
  const router = Router();

  router.get('/events/:slug/registration', async (req, res) => {
    const parsedSlug = slugSchema.safeParse(req.params.slug);
    if (!parsedSlug.success) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const eventDoc = await Event.findOne({
      slug: parsedSlug.data,
      publicationStatus: 'published',
      deletedAt: null,
      publishedRevision: { $ne: null },
    })
      .populate('publishedRevision', 'snapshot')
      .lean();

    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');
    const snap = eventDoc.publishedRevision?.snapshot;
    const reg = snap?.registration ?? {};
    const availability = deriveEventRegistrationAvailability(eventDoc);

    sendSuccess(res, {
      event: { id: String(eventDoc._id), slug: snap.slug, title: snap.title, venue: snap.venue ?? null },
      mode: reg.mode ?? 'none',
      enabled: Boolean(reg.enabled),
      format: reg.format ?? 'individual',
      minTeamSize: reg.minTeamSize ?? 2,
      maxTeamSize: reg.maxTeamSize ?? 4,
      maxAttendees: reg.maxAttendees ?? null,
      maxTeams: reg.maxTeams ?? null,
      approvalMode: reg.approvalMode ?? 'automatic',
      waitlistEnabled: Boolean(reg.waitlistEnabled),
      eligibility: reg.eligibility ?? null,
      cancellationPolicy: reg.cancellationPolicy ?? null,
      instructions: reg.instructions ?? null,
      opensAt: reg.opensAt ?? null,
      closesAt: reg.closesAt ?? null,
      formVersion: reg.formVersion ?? 1,
      formFields: [...(reg.formFields ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
      ...availability,
    });
  });

  router.post('/events/:slug/registrations', regLimiter, async (req, res) => {
    const parsedSlug = slugSchema.safeParse(req.params.slug);
    if (!parsedSlug.success) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const parsed = submitRegistrationBody.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid registration submission.');
    }

    const result = await submitInternalEventRegistration({
      eventSlug: parsedSlug.data,
      body: parsed.data,
      requestId: req.requestId,
    });

    const settingsDoc = await SiteSettings.findOne({ _id: SITE_SETTINGS_ID, publicationStatus: 'published', deletedAt: null })
      .populate('publishedRevision', 'snapshot')
      .lean();

    sendSuccess(res, {
      ...result,
      officialEmail: settingsDoc?.publishedRevision?.snapshot?.officialEmail ?? null,
    }, 201);
  });

  return router;
}
