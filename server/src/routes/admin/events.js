import { Router } from 'express';
import { z } from 'zod';
import { Event } from '../../models/event.js';
import { FORM_FIELD_TYPES } from '../../models/recruitment-drive.js';
import {
  archiveContent, createDraft, listPaginated, publishContent,
  restoreContent, rollbackContent, softDeleteContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { getEventTemporalState } from '../../services/event-schedule.js';
import { prepareExternalPublicMedia, prepareMediaForPublication, validateMediaReferences } from '../../services/reference-integrity.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  httpsUrl, isoDateSchema, localDateSchema, objectId, optionalText,
  paginationQuery, rollbackBody, safeText, sanitizeSearchRegex, seoSchema, slugSchema, timezoneSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const scheduleSchema = z.strictObject({
  timezone: timezoneSchema.default('Asia/Kolkata'),
  verification: z.enum(['unconfirmed', 'confirmed']).default('unconfirmed'),
  startsOn: localDateSchema.nullable().optional(),
  endsOn: localDateSchema.nullable().optional(),
  startAt: isoDateSchema.nullable().optional(),
  endAt: isoDateSchema.nullable().optional(),
});

const regFormFieldSchema = z.strictObject({
  key: slugSchema,
  label: safeText(150),
  type: z.enum(FORM_FIELD_TYPES),
  scope: z.enum(['individual', 'team', 'both']).default('individual'),
  helpText: optionalText(300),
  required: z.boolean().default(false),
  options: z.array(safeText(120)).max(40).default([]),
  minLength: z.number().int().min(0).max(5000).nullable().optional(),
  maxLength: z.number().int().min(1).max(5000).nullable().optional(),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
  displayOrder: z.number().int().min(0).max(1000).default(0),
});

const registrationSchema = z.strictObject({
  mode: z.enum(['internal', 'external', 'none']).default('none'),
  enabled: z.boolean().default(false),
  opensAt: isoDateSchema.nullable().optional(),
  closesAt: isoDateSchema.nullable().optional(),
  externalUrl: httpsUrl.nullable().optional(),
  format: z.enum(['individual', 'team', 'both']).default('individual'),
  minTeamSize: z.number().int().min(1).max(20).default(2),
  maxTeamSize: z.number().int().min(1).max(20).default(4),
  maxAttendees: z.number().int().min(1).max(100_000).nullable().optional(),
  maxTeams: z.number().int().min(1).max(50_000).nullable().optional(),
  approvalMode: z.enum(['automatic', 'manual']).default('automatic'),
  waitlistEnabled: z.boolean().default(false),
  eligibility: optionalText(1500),
  cancellationPolicy: optionalText(1000),
  instructions: optionalText(2000),
  formFields: z.array(regFormFieldSchema).max(40).optional(),
  notice: optionalText(1000),
});

const eventFields = {
  title: safeText(180),
  legacyIds: z.array(safeText(100)).max(12).optional(),
  summary: safeText(500),
  description: optionalText(12_000),
  category: z.enum(['hackathon', 'workshop', 'community', 'contest', 'other']),
  schedule: scheduleSchema.optional(),
  venue: optionalText(250),
  eventWebsiteUrl: httpsUrl.nullable().optional(),
  topics: z.array(safeText(120)).max(30).optional(),
  organizers: z.strictObject({
    organization: optionalText(160),
    contactName: optionalText(120),
    information: optionalText(1000),
  }).nullable().optional(),
  coverMedia: objectId.nullable().optional(),
  posterMedia: objectId.nullable().optional(),
  registration: registrationSchema.optional(),
  outcome: z.enum(['unconfirmed', 'completed', 'cancelled', 'postponed']).optional(),
  featured: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
  seo: seoSchema.optional(),
};

const createEventBody = z.strictObject({ ...eventFields, slug: slugSchema });
const updateEventBody = z.strictObject({ ...eventFields, version: z.number().int().min(0).optional() }).partial();

const listQuery = paginationQuery.extend({
  category: z.enum(['hackathon', 'workshop', 'community', 'contest', 'other']).optional(),
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
  outcome: z.enum(['unconfirmed', 'completed', 'cancelled', 'postponed']).optional(),
  temporalState: z.enum(['upcoming', 'ongoing', 'elapsed', 'unconfirmed']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  dateFrom: localDateSchema.optional(),
  dateTo: localDateSchema.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['updatedAt', 'startsOn', 'displayOrder', 'title']).default('updatedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

const sortMap = {
  updatedAt: 'updatedAt',
  startsOn: 'schedule.startsOn',
  displayOrder: 'displayOrder',
  title: 'title',
};

async function validateEventRefs(data, session, existingDoc) {
  await validateMediaReferences([data.coverMedia, data.posterMedia, data.seo?.socialImage], { session });
  if (data.registration && existingDoc?.registration) {
    data.registration.confirmedAttendeesCount = existingDoc.registration.confirmedAttendeesCount ?? 0;
    data.registration.confirmedTeamsCount = existingDoc.registration.confirmedTeamsCount ?? 0;
  }
}

function buildEventSnapshot(doc) {
  let regSnap = doc.registration ? JSON.parse(JSON.stringify(doc.registration)) : null;
  if (regSnap) {
    delete regSnap.confirmedAttendeesCount;
    delete regSnap.confirmedTeamsCount;
  }
  return {
    title: doc.title,
    slug: doc.slug,
    legacyIds: doc.legacyIds ?? [],
    summary: doc.summary,
    description: doc.description ?? null,
    category: doc.category,
    schedule: doc.schedule ? JSON.parse(JSON.stringify(doc.schedule)) : null,
    venue: doc.venue ?? null,
    eventWebsiteUrl: doc.eventWebsiteUrl ?? null,
    topics: doc.topics ?? [],
    organizers: doc.organizers ? JSON.parse(JSON.stringify(doc.organizers)) : null,
    coverMedia: doc.coverMedia ? String(doc.coverMedia) : null,
    posterMedia: doc.posterMedia ? String(doc.posterMedia) : null,
    registration: regSnap,
    outcome: doc.outcome,
    featured: Boolean(doc.featured),
    displayOrder: doc.displayOrder ?? 0,
    seo: doc.seo ? JSON.parse(JSON.stringify(doc.seo)) : {},
  };
}

function applyEventSnapshot(doc, snap) {
  const prevAttendees = doc.registration?.confirmedAttendeesCount ?? 0;
  const prevTeams = doc.registration?.confirmedTeamsCount ?? 0;
  for (const key of [
    'title', 'legacyIds', 'summary', 'description', 'category', 'schedule', 'venue',
    'eventWebsiteUrl', 'topics', 'organizers', 'coverMedia', 'posterMedia', 'registration', 'outcome',
    'featured', 'displayOrder', 'seo',
  ]) {
    doc.set(key, snap[key] ?? null);
  }
  if (doc.registration) {
    doc.registration.confirmedAttendeesCount = prevAttendees;
    doc.registration.confirmedTeamsCount = prevTeams;
  }
}

export function adminEventRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('events:read'), async (req, res) => {
    const q = listQuery.parse(req.query);
    const filter = { deletedAt: null };
    if (q.category) filter.category = q.category;
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.outcome) filter.outcome = q.outcome;
    if (q.featured) filter.featured = q.featured === 'true';
    if (q.dateFrom || q.dateTo) {
      filter['schedule.startsOn'] = {};
      if (q.dateFrom) filter['schedule.startsOn'].$gte = q.dateFrom;
      if (q.dateTo) filter['schedule.startsOn'].$lte = q.dateTo;
    }
    if (q.search) {
      const rx = new RegExp(sanitizeSearchRegex(q.search), 'i');
      filter.$or = [{ title: rx }, { summary: rx }, { venue: rx }];
    }

    const dir = q.order === 'asc' ? 1 : -1;
    const sort = { [sortMap[q.sort]]: dir, _id: dir };

    if (q.temporalState) {
      const all = await Event.find(filter).sort(sort).limit(500).lean();
      const now = new Date();
      const filtered = all
        .map(item => ({ ...item, temporalState: getEventTemporalState(item.schedule, now) }))
        .filter(item => item.temporalState === q.temporalState);
      const start = (q.page - 1) * q.limit;
      const paged = filtered.slice(start, start + q.limit);
      return sendPaginated(res, paged, {
        page: q.page,
        limit: q.limit,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / q.limit),
      });
    }

    const { items, pagination } = await listPaginated(Event, filter, { page: q.page, limit: q.limit, sort });
    const now = new Date();
    return sendPaginated(
      res,
      items.map(item => ({ ...item, temporalState: getEventTemporalState(item.schedule, now) })),
      pagination,
    );
  });

  router.post('/', ...guards.mutate('events:create', createEventBody), async (req, res) => {
    const doc = await createDraft({
      Model: Event, contentType: 'event', data: req.input, auth: req.auth, requestId: req.id, validateRefs: validateEventRefs,
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('events:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Event.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');
    return sendSuccess(res, { ...doc, temporalState: getEventTemporalState(doc.schedule) });
  });

  router.patch('/:id', ...guards.mutate('events:update', updateEventBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: Event, contentType: 'event', id, data, expectedVersion: version,
      auth: req.auth, requestId: req.id, validateRefs: validateEventRefs,
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('events:delete', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: Event, contentType: 'event', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('events:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: Event, contentType: 'event', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      prepareExternalMedia: (doc) => prepareExternalPublicMedia([doc.coverMedia, doc.posterMedia, doc.seo?.socialImage], { cloudinaryCfg: cloudinary }),
      validateBeforePublish: (doc, session) => prepareMediaForPublication([doc.coverMedia, doc.posterMedia, doc.seo?.socialImage], { session }),
      buildSnapshot: buildEventSnapshot,
      buildListing: (doc) => ({
        featured: Boolean(doc.featured),
        displayOrder: doc.displayOrder ?? 0,
        category: doc.category,
        startsOn: doc.schedule?.startsOn ?? null,
      }),
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('events:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: Event, contentType: 'event', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('events:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: Event, contentType: 'event', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('events:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: Event, contentType: 'event', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('events:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const q = paginationQuery.parse(req.query);
    const { items, pagination } = await listRevisions('event', id, q);
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('events:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('event', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('events:update', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: Event, contentType: 'event', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      validateSnapshotRefs: (snap, session) => validateMediaReferences([snap.coverMedia, snap.posterMedia, snap.seo?.socialImage], { session }),
      applySnapshot: applyEventSnapshot,
    }));
  });

  return router;
}
