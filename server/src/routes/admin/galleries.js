import { Router } from 'express';
import { z } from 'zod';
import { Event } from '../../models/event.js';
import { Gallery } from '../../models/gallery.js';
import {
  archiveContent, createDraft, listPaginated, publishContent,
  restoreContent, rollbackContent, softDeleteContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { assertDocumentExists, prepareExternalPublicMedia, prepareMediaForPublication, validateMediaReferences } from '../../services/reference-integrity.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  objectId, optionalText, paginationQuery, rollbackBody, safeText,
  sanitizeSearchRegex, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const galleryItemSchema = z.strictObject({
  media: objectId,
  caption: optionalText(500),
  altOverride: optionalText(300),
});

const galleryFields = {
  title: safeText(180),
  description: optionalText(3000),
  event: objectId.nullable().optional(),
  coverMedia: objectId.nullable().optional(),
  items: z.array(galleryItemSchema).max(100).optional(),
  featured: z.boolean().optional(),
  attributionStatus: z.enum(['pending', 'verified', 'disputed']).optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
};

const createGalleryBody = z.strictObject({ ...galleryFields, slug: slugSchema });
const updateGalleryBody = z.strictObject({ ...galleryFields, version: z.number().int().min(0).optional() }).partial();

const listQuery = paginationQuery.extend({
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
  attributionStatus: z.enum(['pending', 'verified', 'disputed']).optional(),
  event: objectId.optional(),
  featured: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional(),
});

async function validateGalleryRefs(data, session, { requireVerified = false } = {}) {
  if (data.event) await assertDocumentExists(Event, data.event, 'event', { session });
  const mediaIds = [data.coverMedia, ...(data.items ?? []).map(item => item.media)];
  await validateMediaReferences(mediaIds, { requireVerified, session });
}

function buildGallerySnapshot(doc) {
  return {
    title: doc.title,
    slug: doc.slug,
    description: doc.description ?? null,
    event: doc.event ? String(doc.event) : null,
    coverMedia: doc.coverMedia ? String(doc.coverMedia) : null,
    items: (doc.items ?? []).map(item => ({
      media: String(item.media),
      caption: item.caption ?? null,
      altOverride: item.altOverride ?? null,
    })),
    featured: Boolean(doc.featured),
    attributionStatus: doc.attributionStatus,
    displayOrder: doc.displayOrder ?? 0,
  };
}

function applyGallerySnapshot(doc, snap) {
  for (const key of ['title', 'description', 'event', 'coverMedia', 'items', 'featured', 'attributionStatus', 'displayOrder']) {
    doc.set(key, snap[key] ?? null);
  }
}

export function adminGalleryRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('galleries:read'), async (req, res) => {
    const q = listQuery.parse(req.query);
    const filter = { deletedAt: null };
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.attributionStatus) filter.attributionStatus = q.attributionStatus;
    if (q.event) filter.event = q.event;
    if (q.featured) filter.featured = q.featured === 'true';
    if (q.search) filter.title = new RegExp(sanitizeSearchRegex(q.search), 'i');

    const { items, pagination } = await listPaginated(Gallery, filter, {
      page: q.page, limit: q.limit, sort: { displayOrder: 1, updatedAt: -1, _id: -1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('galleries:create', createGalleryBody), async (req, res) => {
    const doc = await createDraft({
      Model: Gallery, contentType: 'gallery', data: req.input, auth: req.auth, requestId: req.id,
      validateRefs: (data, session) => validateGalleryRefs(data, session),
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('galleries:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Gallery.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Gallery not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('galleries:update', updateGalleryBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: Gallery, contentType: 'gallery', id, data, expectedVersion: version,
      auth: req.auth, requestId: req.id,
      validateRefs: (patch, session) => validateGalleryRefs(patch, session),
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('galleries:delete', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: Gallery, contentType: 'gallery', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('galleries:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: Gallery, contentType: 'gallery', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      prepareExternalMedia: (doc) => prepareExternalPublicMedia([doc.coverMedia, ...(doc.items ?? []).map(item => item.media)], { cloudinaryCfg: cloudinary }),
      validateBeforePublish: async (doc, session) => {
        if (doc.attributionStatus !== 'verified') {
          throw new ApiError(422, 'UNVERIFIED_ATTRIBUTION', 'Verify gallery attribution before publishing.');
        }
        if ((doc.items ?? []).length === 0) {
          throw new ApiError(422, 'EMPTY_GALLERY', 'Add at least one verified media item before publishing.');
        }
        if (doc.event) await assertDocumentExists(Event, doc.event, 'event', { session });
        return prepareMediaForPublication([doc.coverMedia, ...(doc.items ?? []).map(item => item.media)], { session });
      },
      buildSnapshot: buildGallerySnapshot,
      buildListing: (doc) => ({
        featured: Boolean(doc.featured),
        displayOrder: doc.displayOrder ?? 0,
        event: doc.event ?? null,
        verificationStatus: doc.attributionStatus,
      }),
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('galleries:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: Gallery, contentType: 'gallery', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('galleries:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: Gallery, contentType: 'gallery', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('galleries:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: Gallery, contentType: 'gallery', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('galleries:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { items, pagination } = await listRevisions('gallery', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('galleries:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('gallery', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('galleries:update', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: Gallery, contentType: 'gallery', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      validateSnapshotRefs: (snap, session) => validateGalleryRefs(snap, session),
      applySnapshot: applyGallerySnapshot,
    }));
  });

  return router;
}
