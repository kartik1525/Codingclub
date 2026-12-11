import { Router } from 'express';
import { z } from 'zod';
import { TechnicalArea } from '../../models/technical-area.js';
import {
  archiveContent, createDraft, listPaginated, publishContent,
  restoreContent, rollbackContent, softDeleteContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  objectId, optionalText, paginationQuery, rollbackBody, safeText,
  sanitizeSearchRegex, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const ALLOWED_ICONS = [
  'code-2', 'brain-circuit', 'network', 'trophy', 'terminal',
  'cpu', 'globe', 'database', 'shield', 'layers', 'git-branch', 'sparkles',
];

const activitySchema = z.strictObject({
  title: safeText(150),
  description: safeText(2000),
});

const areaFields = {
  name: safeText(150),
  shortName: optionalText(80),
  summary: safeText(500),
  overview: optionalText(8000),
  icon: z.enum(ALLOWED_ICONS),
  topics: z.array(safeText(160)).max(30).optional(),
  tools: z.array(safeText(120)).max(30).optional(),
  learningActivities: z.array(activitySchema).max(25).optional(),
  contributionOpportunities: z.array(activitySchema).max(25).optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
};

const createAreaBody = z.strictObject({ ...areaFields, slug: slugSchema });
const updateAreaBody = z.strictObject({ ...areaFields, version: z.number().int().min(0).optional() }).partial();

function buildAreaSnapshot(doc) {
  return {
    name: doc.name,
    shortName: doc.shortName ?? null,
    slug: doc.slug,
    summary: doc.summary,
    overview: doc.overview ?? null,
    icon: doc.icon,
    topics: doc.topics ?? [],
    tools: doc.tools ?? [],
    learningActivities: (doc.learningActivities ?? []).map(a => ({ title: a.title, description: a.description })),
    contributionOpportunities: (doc.contributionOpportunities ?? []).map(a => ({ title: a.title, description: a.description })),
    displayOrder: doc.displayOrder ?? 0,
  };
}

function applyAreaSnapshot(doc, snap) {
  for (const key of ['name', 'shortName', 'summary', 'overview', 'icon', 'topics', 'tools', 'learningActivities', 'contributionOpportunities', 'displayOrder']) {
    doc.set(key, snap[key] ?? null);
  }
}

export function adminTechnicalAreaRoutes(browserAuth, origins) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('technical-areas:read'), async (req, res) => {
    const q = paginationQuery.extend({
      publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
      search: z.string().trim().max(100).optional(),
    }).parse(req.query);
    const filter = { deletedAt: null };
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.search) filter.name = new RegExp(sanitizeSearchRegex(q.search), 'i');

    const { items, pagination } = await listPaginated(TechnicalArea, filter, {
      page: q.page, limit: q.limit, sort: { displayOrder: 1, _id: 1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('technical-areas:create', createAreaBody), async (req, res) => {
    const doc = await createDraft({
      Model: TechnicalArea, contentType: 'technicalArea', data: req.input, auth: req.auth, requestId: req.id,
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('technical-areas:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await TechnicalArea.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Technical area not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('technical-areas:update', updateAreaBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: TechnicalArea, contentType: 'technicalArea', id, data, expectedVersion: version, auth: req.auth, requestId: req.id,
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('technical-areas:delete', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: TechnicalArea, contentType: 'technicalArea', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('technical-areas:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: TechnicalArea, contentType: 'technicalArea', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      buildSnapshot: buildAreaSnapshot,
      buildListing: (doc) => ({ displayOrder: doc.displayOrder ?? 0 }),
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('technical-areas:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: TechnicalArea, contentType: 'technicalArea', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('technical-areas:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: TechnicalArea, contentType: 'technicalArea', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('technical-areas:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: TechnicalArea, contentType: 'technicalArea', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('technical-areas:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { items, pagination } = await listRevisions('technicalArea', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('technical-areas:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('technicalArea', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('technical-areas:update', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: TechnicalArea, contentType: 'technicalArea', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      applySnapshot: applyAreaSnapshot,
    }));
  });

  return router;
}
