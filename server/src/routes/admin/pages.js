import { Router } from 'express';
import { z } from 'zod';
import { PageContent } from '../../models/page-content.js';
import {
  createDraft, listPaginated, publishContent, rollbackContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { prepareExternalPublicMedia, prepareMediaForPublication, validateMediaReferences } from '../../services/reference-integrity.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  ctaSchema, objectId, optionalText, paginationQuery, rollbackBody, safeText, seoSchema, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const PAGE_NAMES = ['home', 'about'];
const SECTION_TYPES = [
  'hero', 'highlights', 'intro', 'technical-areas', 'events', 'projects',
  'team', 'gallery', 'terminal', 'call-to-action', 'origin', 'principles', 'affiliation', 'culture',
];

const sectionItemSchema = z.strictObject({
  label: safeText(140),
  value: optionalText(140),
  description: optionalText(1000),
  media: objectId.nullable().optional(),
  cta: ctaSchema.nullable().optional(),
});

const sectionSchema = z.strictObject({
  key: slugSchema,
  type: z.enum(SECTION_TYPES),
  heading: optionalText(180),
  description: optionalText(2500),
  paragraphs: z.array(safeText(2500)).max(12).optional(),
  media: z.array(objectId).max(12).optional(),
  items: z.array(sectionItemSchema).max(12).optional(),
  ctas: z.array(ctaSchema).max(4).optional(),
  visible: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
});

const createPageBody = z.strictObject({
  page: z.enum(PAGE_NAMES),
  title: safeText(180),
  sections: z.array(sectionSchema).max(16).optional(),
  seo: seoSchema.optional(),
});

const updatePageBody = z.strictObject({
  title: safeText(180),
  sections: z.array(sectionSchema).max(16),
  seo: seoSchema,
  version: z.number().int().min(0),
}).partial();

async function resolvePageId(idOrPage) {
  if (PAGE_NAMES.includes(idOrPage)) {
    const doc = await PageContent.findOne({ page: idOrPage, deletedAt: null }).select('_id').lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', `Page content for '${idOrPage}' has not been created yet.`);
    return String(doc._id);
  }
  return objectId.parse(idOrPage);
}

function collectPageMedia(data) {
  const ids = [data.seo?.socialImage];
  for (const section of data.sections ?? []) {
    ids.push(...(section.media ?? []));
    for (const item of section.items ?? []) ids.push(item.media);
  }
  return ids;
}

function buildPageSnapshot(doc) {
  return {
    page: doc.page,
    title: doc.title,
    sections: JSON.parse(JSON.stringify(doc.sections ?? [])),
    seo: doc.seo ? JSON.parse(JSON.stringify(doc.seo)) : {},
  };
}

function applyPageSnapshot(doc, snap) {
  doc.set('title', snap.title);
  doc.set('sections', snap.sections ?? []);
  doc.set('seo', snap.seo ?? {});
}

export function adminPageRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('pages:read'), async (req, res) => {
    const { items, pagination } = await listPaginated(PageContent, { deletedAt: null }, {
      ...paginationQuery.parse(req.query), sort: { page: 1, _id: 1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('pages:create', createPageBody), async (req, res) => {
    const doc = await createDraft({
      Model: PageContent, contentType: 'pageContent', data: req.input, auth: req.auth, requestId: req.id,
      validateRefs: (data, session) => validateMediaReferences(collectPageMedia(data), { session }),
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:idOrPage', ...guards.read('pages:read'), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    const doc = await PageContent.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Page content not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:idOrPage', ...guards.mutate('pages:update', updatePageBody), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: PageContent, contentType: 'pageContent', id, data, expectedVersion: version,
      auth: req.auth, requestId: req.id,
      validateRefs: (patch, session) => validateMediaReferences(collectPageMedia(patch), { session }),
    });
    return sendSuccess(res, doc);
  });

  router.post('/:idOrPage/publish', ...guards.mutate('pages:publish', versionBody), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    return sendSuccess(res, await publishContent({
      Model: PageContent, contentType: 'pageContent', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      prepareExternalMedia: (doc) => prepareExternalPublicMedia(collectPageMedia(doc), { cloudinaryCfg: cloudinary }),
      validateBeforePublish: (doc, session) => prepareMediaForPublication(collectPageMedia(doc), { session }),
      buildSnapshot: buildPageSnapshot,
    }));
  });

  router.post('/:idOrPage/unpublish', ...guards.mutate('pages:publish', versionBody), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    return sendSuccess(res, await unpublishContent({
      Model: PageContent, contentType: 'pageContent', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:idOrPage/revisions', ...guards.read('pages:read'), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    const { items, pagination } = await listRevisions('pageContent', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:idOrPage/revisions/:revisionId', ...guards.read('pages:read'), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('pageContent', id, revisionId));
  });

  router.post('/:idOrPage/rollback', ...guards.mutate('pages:update', rollbackBody), async (req, res) => {
    const id = await resolvePageId(req.params.idOrPage);
    return sendSuccess(res, await rollbackContent({
      Model: PageContent, contentType: 'pageContent', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      validateSnapshotRefs: (snap, session) => validateMediaReferences(collectPageMedia(snap), { session }),
      applySnapshot: applyPageSnapshot,
    }));
  });

  return router;
}
