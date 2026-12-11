import { Router } from 'express';
import { z } from 'zod';
import { Achievement } from '../../models/achievement.js';
import { Event } from '../../models/event.js';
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
  localDateSchema, objectId, paginationQuery, rollbackBody, safeText,
  sanitizeSearchRegex, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const participantSchema = z.strictObject({
  name: safeText(150),
  member: objectId.nullable().optional(),
});

const achievementFields = {
  title: safeText(180),
  description: safeText(8000),
  category: z.enum(['competition', 'project', 'recognition', 'community', 'other']),
  date: localDateSchema.nullable().optional(),
  participants: z.array(participantSchema).max(40).optional(),
  event: objectId.nullable().optional(),
  project: objectId.nullable().optional(),
  media: z.array(objectId).max(30).optional(),
  verificationStatus: z.enum(['pending', 'verified', 'disputed']).optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
};

const createAchievementBody = z.strictObject({ ...achievementFields, slug: slugSchema });
const updateAchievementBody = z.strictObject({ ...achievementFields, version: z.number().int().min(0).optional() }).partial();

async function validateAchievementRefs(data, session, { requireVerifiedMedia = false } = {}) {
  if (data.event) await assertDocumentExists(Event, data.event, 'event', { session });
  if (data.project) await assertDocumentExists(Project, data.project, 'project', { session });
  for (const p of data.participants ?? []) {
    if (p.member) await assertDocumentExists(TeamMember, p.member, 'team member', { session });
  }
  await validateMediaReferences(data.media ?? [], { requireVerified: requireVerifiedMedia, session });
}

function buildAchievementSnapshot(doc) {
  return {
    title: doc.title,
    slug: doc.slug,
    description: doc.description,
    category: doc.category,
    date: doc.date ?? null,
    participants: (doc.participants ?? []).map(p => ({ name: p.name, member: p.member ? String(p.member) : null })),
    event: doc.event ? String(doc.event) : null,
    project: doc.project ? String(doc.project) : null,
    media: (doc.media ?? []).map(String),
    verificationStatus: doc.verificationStatus,
    displayOrder: doc.displayOrder ?? 0,
  };
}

function applyAchievementSnapshot(doc, snap) {
  for (const key of ['title', 'description', 'category', 'date', 'participants', 'event', 'project', 'media', 'verificationStatus', 'displayOrder']) {
    doc.set(key, snap[key] ?? null);
  }
}

export function adminAchievementRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('achievements:read'), async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(['competition', 'project', 'recognition', 'community', 'other']).optional(),
      publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
      verificationStatus: z.enum(['pending', 'verified', 'disputed']).optional(),
      search: z.string().trim().max(100).optional(),
    }).parse(req.query);
    const filter = { deletedAt: null };
    if (q.category) filter.category = q.category;
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.verificationStatus) filter.verificationStatus = q.verificationStatus;
    if (q.search) filter.title = new RegExp(sanitizeSearchRegex(q.search), 'i');

    const { items, pagination } = await listPaginated(Achievement, filter, {
      page: q.page, limit: q.limit, sort: { displayOrder: 1, updatedAt: -1, _id: -1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('achievements:create', createAchievementBody), async (req, res) => {
    const doc = await createDraft({
      Model: Achievement, contentType: 'achievement', data: req.input, auth: req.auth, requestId: req.id,
      validateRefs: (data, session) => validateAchievementRefs(data, session),
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('achievements:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Achievement.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Achievement not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('achievements:update', updateAchievementBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: Achievement, contentType: 'achievement', id, data, expectedVersion: version,
      auth: req.auth, requestId: req.id,
      validateRefs: (patch, session) => validateAchievementRefs(patch, session),
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('achievements:delete', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: Achievement, contentType: 'achievement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('achievements:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: Achievement, contentType: 'achievement', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      prepareExternalMedia: (doc) => prepareExternalPublicMedia(doc.media ?? [], { cloudinaryCfg: cloudinary }),
      validateBeforePublish: async (doc, session) => {
        if (doc.verificationStatus !== 'verified') {
          throw new ApiError(422, 'UNVERIFIED_ACHIEVEMENT', 'Verify the achievement before publishing.');
        }
        if (doc.event) await assertDocumentExists(Event, doc.event, 'event', { session });
        if (doc.project) await assertDocumentExists(Project, doc.project, 'project', { session });
        for (const p of doc.participants ?? []) {
          if (p.member) await assertDocumentExists(TeamMember, p.member, 'team member', { session });
        }
        return prepareMediaForPublication(doc.media ?? [], { session });
      },
      buildSnapshot: buildAchievementSnapshot,
      buildListing: (doc) => ({
        displayOrder: doc.displayOrder ?? 0,
        category: doc.category,
        verificationStatus: doc.verificationStatus,
      }),
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('achievements:publish', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: Achievement, contentType: 'achievement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('achievements:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: Achievement, contentType: 'achievement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id, checkReferences: false,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('achievements:archive', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: Achievement, contentType: 'achievement', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('achievements:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { items, pagination } = await listRevisions('achievement', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('achievements:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('achievement', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('achievements:update', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: Achievement, contentType: 'achievement', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      validateSnapshotRefs: (snap, session) => validateAchievementRefs(snap, session),
      applySnapshot: applyAchievementSnapshot,
    }));
  });

  return router;
}
