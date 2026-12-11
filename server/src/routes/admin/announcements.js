import { Router } from 'express';
import { z } from 'zod';
import { Announcement } from '../../models/announcement.js';
import {
  archiveContent, createDraft, listPaginated, publishContent,
  restoreContent, rollbackContent, softDeleteContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  ctaSchema, isoDateSchema, objectId, paginationQuery, rollbackBody,
  safeText, sanitizeSearchRegex, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const announcementFields = {
  title: safeText(180),
  description: safeText(6000),
  category: z.enum(['club', 'event', 'membership', 'opportunity', 'other']),
  priority: z.enum(['normal', 'high', 'urgent']).optional(),
  cta: ctaSchema.nullable().optional(),
  startsAt: isoDateSchema.nullable().optional(),
  expiresAt: isoDateSchema.nullable().optional(),
  featured: z.boolean().optional(),
};

const createAnnouncementBody = z.strictObject({ ...announcementFields, slug: slugSchema });
const updateAnnouncementBody = z.strictObject({ ...announcementFields, version: z.number().int().min(0).optional() }).partial();

function buildAnnouncementSnapshot(doc) {
  return {
    title: doc.title,
    slug: doc.slug,
    description: doc.description,
    category: doc.category,
    priority: doc.priority,
    cta: doc.cta ? JSON.parse(JSON.stringify(doc.cta)) : null,
    startsAt: doc.startsAt ? doc.startsAt.toISOString() : null,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    featured: Boolean(doc.featured),
  };
}

function applyAnnouncementSnapshot(doc, snap) {
  for (const key of ['title', 'description', 'category', 'priority', 'cta', 'startsAt', 'expiresAt', 'featured']) {
    doc.set(key, snap[key] ?? null);
  }
}

export function adminAnnouncementRoutes(browserAuth, origins) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('announcements:read'), async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(['club', 'event', 'membership', 'opportunity', 'other']).optional(),
      publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
      priority: z.enum(['normal', 'high', 'urgent']).optional(),
      search: z.string().trim().max(100).optional(),
    }).parse(req.query);
    const filter = { deletedAt: null };
    if (q.category) filter.category = q.category;
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.priority) filter.priority = q.priority;
    if (q.search) filter.title = new RegExp(sanitizeSearchRegex(q.search), 'i');

    const { items, pagination } = await listPaginated(Announcement, filter, {
      page: q.page, limit: q.limit, sort: { updatedAt: -1, _id: -1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('announcements:create', createAnnouncementBody), async (req, res) => {
    const doc = await createDraft({
      Model: Announcement, contentType: 'announcement', data: req.input, auth: req.auth, requestId: req.id,
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('announcements:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Announcement.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Announcement not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('announcements:update', updateAnnouncementBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: Announcement, contentType: 'announcement', id, data, expectedVersion: version, auth: req.auth, requestId: req.id,
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('announcements:delete', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: Announcement, contentType: 'announcement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('announcements:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: Announcement, contentType: 'announcement', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      buildSnapshot: buildAnnouncementSnapshot,
      buildListing: (doc) => ({
        featured: Boolean(doc.featured),
        category: doc.category,
        startsAt: doc.startsAt ?? null,
        expiresAt: doc.expiresAt ?? null,
      }),
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('announcements:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: Announcement, contentType: 'announcement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('announcements:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: Announcement, contentType: 'announcement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('announcements:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: Announcement, contentType: 'announcement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('announcements:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { items, pagination } = await listRevisions('announcement', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('announcements:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('announcement', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('announcements:update', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: Announcement, contentType: 'announcement', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      applySnapshot: applyAnnouncementSnapshot,
    }));
  });

  return router;
}
