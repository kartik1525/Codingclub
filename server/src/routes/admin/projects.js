import { Router } from 'express';
import { z } from 'zod';
import { Project } from '../../models/project.js';
import { TeamMember } from '../../models/team.js';
import {
  archiveContent, createDraft, listPaginated, publishContent,
  restoreContent, rollbackContent, softDeleteContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { assertDocumentExists, prepareExternalPublicMedia, prepareMediaForPublication, validateMediaReferences } from '../../services/reference-integrity.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  httpsUrl, isoDateSchema, objectId, optionalText, paginationQuery, rollbackBody,
  safeText, sanitizeSearchRegex, seoSchema, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const linkSchema = z.strictObject({
  url: httpsUrl.nullable().optional(),
  verificationStatus: z.enum(['pending', 'verified', 'disputed']).default('pending'),
  verifiedAt: isoDateSchema.nullable().optional(),
});

const contributorSchema = z.strictObject({
  name: safeText(150),
  member: objectId.nullable().optional(),
});

const projectFields = {
  title: safeText(180),
  summary: safeText(500),
  description: optionalText(12_000),
  context: optionalText(3000),
  category: z.enum(['web', 'hackathon', 'community', 'other']),
  year: z.number().int().min(1900).max(2200).nullable().optional(),
  technologyStack: z.array(safeText(80)).max(30).optional(),
  contributors: z.array(contributorSchema).max(30).optional(),
  coverMedia: objectId.nullable().optional(),
  additionalMedia: z.array(objectId).max(30).optional(),
  repository: linkSchema.nullable().optional(),
  demonstration: linkSchema.nullable().optional(),
  developmentStatus: z.enum(['concept', 'prototype', 'in-development', 'active', 'maintained', 'retired']).optional(),
  featured: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
  seo: seoSchema.optional(),
};

const createProjectBody = z.strictObject({ ...projectFields, slug: slugSchema });
const updateProjectBody = z.strictObject({ ...projectFields, version: z.number().int().min(0).optional() }).partial();

const listQuery = paginationQuery.extend({
  category: z.enum(['web', 'hackathon', 'community', 'other']).optional(),
  publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
  developmentStatus: z.enum(['concept', 'prototype', 'in-development', 'active', 'maintained', 'retired']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional(),
});

async function validateProjectRefs(data, session, { requireVerifiedMedia = false } = {}) {
  const mediaIds = [data.coverMedia, ...(data.additionalMedia ?? []), data.seo?.socialImage];
  await validateMediaReferences(mediaIds, { requireVerified: requireVerifiedMedia, session });
  for (const c of data.contributors ?? []) {
    if (c.member) await assertDocumentExists(TeamMember, c.member, 'team member', { session });
  }
}

function buildProjectSnapshot(doc) {
  return {
    title: doc.title,
    slug: doc.slug,
    summary: doc.summary,
    description: doc.description ?? null,
    context: doc.context ?? null,
    category: doc.category,
    year: doc.year ?? null,
    technologyStack: doc.technologyStack ?? [],
    contributors: (doc.contributors ?? []).map(c => ({ name: c.name, member: c.member ? String(c.member) : null })),
    coverMedia: doc.coverMedia ? String(doc.coverMedia) : null,
    additionalMedia: (doc.additionalMedia ?? []).map(String),
    repository: doc.repository ? JSON.parse(JSON.stringify(doc.repository)) : null,
    demonstration: doc.demonstration ? JSON.parse(JSON.stringify(doc.demonstration)) : null,
    developmentStatus: doc.developmentStatus,
    featured: Boolean(doc.featured),
    displayOrder: doc.displayOrder ?? 0,
    seo: doc.seo ? JSON.parse(JSON.stringify(doc.seo)) : {},
  };
}

function applyProjectSnapshot(doc, snap) {
  for (const key of [
    'title', 'summary', 'description', 'context', 'category', 'year', 'technologyStack',
    'contributors', 'coverMedia', 'additionalMedia', 'repository', 'demonstration',
    'developmentStatus', 'featured', 'displayOrder', 'seo',
  ]) {
    doc.set(key, snap[key] ?? null);
  }
}

export function adminProjectRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('projects:read'), async (req, res) => {
    const q = listQuery.parse(req.query);
    const filter = { deletedAt: null };
    if (q.category) filter.category = q.category;
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.developmentStatus) filter.developmentStatus = q.developmentStatus;
    if (q.featured) filter.featured = q.featured === 'true';
    if (q.search) {
      const rx = new RegExp(sanitizeSearchRegex(q.search), 'i');
      filter.$or = [{ title: rx }, { summary: rx }];
    }
    const { items, pagination } = await listPaginated(Project, filter, {
      page: q.page, limit: q.limit, sort: { displayOrder: 1, updatedAt: -1, _id: -1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('projects:create', createProjectBody), async (req, res) => {
    const doc = await createDraft({
      Model: Project, contentType: 'project', data: req.input, auth: req.auth, requestId: req.id,
      validateRefs: (data, session) => validateProjectRefs(data, session),
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('projects:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Project.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('projects:update', updateProjectBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: Project, contentType: 'project', id, data, expectedVersion: version,
      auth: req.auth, requestId: req.id, validateRefs: (patch, session) => validateProjectRefs(patch, session),
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('projects:delete', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: Project, contentType: 'project', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('projects:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: Project, contentType: 'project', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      prepareExternalMedia: (doc) => prepareExternalPublicMedia([doc.coverMedia, ...(doc.additionalMedia ?? []), doc.seo?.socialImage], { cloudinaryCfg: cloudinary }),
      validateBeforePublish: async (doc, session) => {
        for (const c of doc.contributors ?? []) {
          if (c.member) await assertDocumentExists(TeamMember, c.member, 'team member', { session });
        }
        return prepareMediaForPublication([doc.coverMedia, ...(doc.additionalMedia ?? []), doc.seo?.socialImage], { session });
      },
      buildSnapshot: buildProjectSnapshot,
      buildListing: (doc) => ({
        featured: Boolean(doc.featured),
        displayOrder: doc.displayOrder ?? 0,
        category: doc.category,
      }),
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('projects:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: Project, contentType: 'project', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('projects:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: Project, contentType: 'project', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('projects:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: Project, contentType: 'project', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('projects:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { items, pagination } = await listRevisions('project', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('projects:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('project', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('projects:update', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: Project, contentType: 'project', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      validateSnapshotRefs: (snap, session) => validateProjectRefs(snap, session),
      applySnapshot: applyProjectSnapshot,
    }));
  });

  return router;
}
