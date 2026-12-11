import { Router } from 'express';
import { z } from 'zod';
import { AcademicSession } from '../../models/academic-session.js';
import { AUDIT_ACTIONS } from '../../models/audit-log.js';
import { TeamAppointment, TeamMember } from '../../models/team.js';
import { adminTransaction } from '../../services/admin-transaction.js';
import { recordAudit } from '../../services/audit.js';
import {
  archiveContent, assertExpectedVersion, createDraft, listPaginated, publishContent,
  restoreContent, rollbackContent, softDeleteContent, unpublishContent, updateDraft,
} from '../../services/content-lifecycle.js';
import { assertDocumentExists, assertNoBlockingReferences, prepareExternalPublicMedia, prepareMediaForPublication, validateMediaReferences } from '../../services/reference-integrity.js';
import { getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  httpsUrl, localDateSchema, objectId, optionalText, paginationQuery, rollbackBody,
  safeText, sanitizeSearchRegex, slugSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const sessionFields = {
  name: safeText(100),
  startsOn: localDateSchema.nullable().optional(),
  endsOn: localDateSchema.nullable().optional(),
  description: optionalText(2500),
};
const createSessionBody = z.strictObject({ ...sessionFields, slug: slugSchema });
const updateSessionBody = z.strictObject({ ...sessionFields, version: z.number().int().min(0).optional() }).partial();

export function adminAcademicSessionRoutes(browserAuth, origins) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('academic-sessions:read'), async (req, res) => {
    const q = paginationQuery.extend({ isCurrent: z.enum(['true', 'false']).optional() }).parse(req.query);
    const filter = {};
    if (q.isCurrent) filter.isCurrent = q.isCurrent === 'true';
    const { items, pagination } = await listPaginated(AcademicSession, filter, {
      page: q.page, limit: q.limit, sort: { isCurrent: -1, startsOn: -1, _id: -1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('academic-sessions:manage', createSessionBody), async (req, res) => {
    const doc = await adminTransaction(async (session) => {
      const created = new AcademicSession({
        ...req.input,
        isCurrent: false,
        createdBy: req.auth.account._id,
        updatedBy: req.auth.account._id,
      });
      await created.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.SESSION_CREATE,
        actor: req.auth.account._id,
        targetType: 'academicSession',
        targetId: created._id,
        requestId: req.id,
        summary: { slug: created.slug, isCurrent: false },
      }, session);
      return created.toObject();
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('academic-sessions:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await AcademicSession.findById(id).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Academic session not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('academic-sessions:manage', updateSessionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await adminTransaction(async (session) => {
      const target = await AcademicSession.findById(id).session(session);
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Academic session not found.');
      assertExpectedVersion(target, version);
      const changedFields = Object.keys(data);
      for (const key of changedFields) target.set(key, data[key]);
      target.updatedBy = req.auth.account._id;
      await target.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.SESSION_UPDATE,
        actor: req.auth.account._id,
        targetType: 'academicSession',
        targetId: target._id,
        requestId: req.id,
        summary: { slug: target.slug, changedFields },
      }, session);
      return target.toObject();
    });
    return sendSuccess(res, doc);
  });

  router.post('/:id/activate', ...guards.mutate('academic-sessions:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const target = await AcademicSession.findById(id).session(session);
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Academic session not found.');
      assertExpectedVersion(target, req.input.version);
      if (!target.startsOn || !target.endsOn) {
        throw new ApiError(422, 'INCOMPLETE_SESSION', 'An academic session needs start and end dates before activation.');
      }
      await AcademicSession.updateMany(
        { isCurrent: true, _id: { $ne: target._id } },
        { $set: { isCurrent: false, updatedBy: req.auth.account._id } },
        { session },
      );
      target.isCurrent = true;
      target.updatedBy = req.auth.account._id;
      await target.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.SESSION_ACTIVATE,
        actor: req.auth.account._id,
        targetType: 'academicSession',
        targetId: target._id,
        requestId: req.id,
        summary: { slug: target.slug, isCurrent: true },
      }, session);
      return target.toObject();
    });
    return sendSuccess(res, doc);
  });

  router.post('/:id/archive', ...guards.mutate('academic-sessions:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const target = await AcademicSession.findById(id).session(session);
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Academic session not found.');
      assertExpectedVersion(target, req.input.version);
      if (target.isCurrent) {
        throw new ApiError(409, 'CURRENT_SESSION', 'Activate another academic session before archiving the current session.');
      }
      await assertNoBlockingReferences('academicSession', target._id, session);
      target.updatedBy = req.auth.account._id;
      await target.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.SESSION_ARCHIVE,
        actor: req.auth.account._id,
        targetType: 'academicSession',
        targetId: target._id,
        requestId: req.id,
        summary: { slug: target.slug, isCurrent: false },
      }, session);
      return target.toObject();
    });
    return sendSuccess(res, doc);
  });

  return router;
}

const individualLinkSchema = z.strictObject({
  type: z.enum(['email', 'github', 'linkedin', 'website', 'other']),
  destination: safeText(2048),
  verifiedAt: z.coerce.date().nullable().optional(),
  publicConsent: z.boolean().default(false),
});

const memberFields = {
  name: safeText(150),
  portrait: objectId.nullable().optional(),
  initials: optionalText(8),
  biography: optionalText(6000),
  responsibilities: z.array(safeText(300)).max(30).optional(),
  technicalInterests: z.array(safeText(100)).max(25).optional(),
  individualLinks: z.array(individualLinkSchema).max(15).optional(),
  visibility: z.enum(['public', 'private']).optional(),
};
const createMemberBody = z.strictObject({ ...memberFields, slug: slugSchema });
const updateMemberBody = z.strictObject({ ...memberFields, version: z.number().int().min(0).optional() }).partial();

function buildMemberSnapshot(doc) {
  return {
    name: doc.name,
    slug: doc.slug,
    portrait: doc.portrait ? String(doc.portrait) : null,
    initials: doc.initials ?? null,
    biography: doc.biography ?? null,
    responsibilities: doc.responsibilities ?? [],
    technicalInterests: doc.technicalInterests ?? [],
    visibility: doc.visibility,
  };
}

function applyMemberSnapshot(doc, snap) {
  for (const key of ['name', 'portrait', 'initials', 'biography', 'responsibilities', 'technicalInterests', 'visibility']) {
    doc.set(key, snap[key] ?? null);
  }
}

export function adminTeamMemberRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('team:read'), async (req, res) => {
    const q = paginationQuery.extend({
      publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
      visibility: z.enum(['public', 'private']).optional(),
      search: z.string().trim().max(100).optional(),
    }).parse(req.query);
    const filter = { deletedAt: null };
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.visibility) filter.visibility = q.visibility;
    if (q.search) filter.name = new RegExp(sanitizeSearchRegex(q.search), 'i');

    const { items, pagination } = await listPaginated(TeamMember, filter, {
      page: q.page, limit: q.limit, sort: { updatedAt: -1, _id: -1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('team:manage', createMemberBody), async (req, res) => {
    const doc = await createDraft({
      Model: TeamMember, contentType: 'teamMember', data: req.input, auth: req.auth, requestId: req.id,
      validateRefs: (data, session) => validateMediaReferences([data.portrait], { session }),
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('team:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await TeamMember.findOne({ _id: id, deletedAt: null }).select('+individualLinks').lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Team member not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('team:manage', updateMemberBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await updateDraft({
      Model: TeamMember, contentType: 'teamMember', id, data, expectedVersion: version,
      auth: req.auth, requestId: req.id,
      validateRefs: (patch, session) => validateMediaReferences([patch.portrait], { session }),
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('team:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await softDeleteContent({
      Model: TeamMember, contentType: 'teamMember', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/publish', ...guards.mutate('team:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await publishContent({
      Model: TeamMember, contentType: 'teamMember', id, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      prepareExternalMedia: (doc) => prepareExternalPublicMedia([doc.portrait], { cloudinaryCfg: cloudinary }),
      validateBeforePublish: (doc, session) => prepareMediaForPublication([doc.portrait], { session }),
      buildSnapshot: buildMemberSnapshot,
    }));
  });

  router.post('/:id/unpublish', ...guards.mutate('team:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await unpublishContent({
      Model: TeamMember, contentType: 'teamMember', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/archive', ...guards.mutate('team:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await archiveContent({
      Model: TeamMember, contentType: 'teamMember', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.post('/:id/restore', ...guards.mutate('team:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await restoreContent({
      Model: TeamMember, contentType: 'teamMember', id, expectedVersion: req.input.version, auth: req.auth, requestId: req.id,
    }));
  });

  router.get('/:id/revisions', ...guards.read('team:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { items, pagination } = await listRevisions('teamMember', id, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/:id/revisions/:revisionId', ...guards.read('team:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('teamMember', id, revisionId));
  });

  router.post('/:id/rollback', ...guards.mutate('team:manage', rollbackBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    return sendSuccess(res, await rollbackContent({
      Model: TeamMember, contentType: 'teamMember', id,
      revisionId: req.input.revisionId, expectedVersion: req.input.version,
      auth: req.auth, requestId: req.id,
      validateSnapshotRefs: (snap, session) => validateMediaReferences([snap.portrait], { session }),
      applySnapshot: applyMemberSnapshot,
    }));
  });

  return router;
}

const appointmentFields = {
  member: objectId,
  academicSession: objectId,
  roleKey: slugSchema,
  designation: safeText(150),
  academicProgram: optionalText(100),
  teamGroup: z.enum(['president', 'executive', 'leads', 'coordinators', 'other']),
  responsibilities: z.array(safeText(300)).max(30).optional(),
  displayOrder: z.number().int().min(0).max(10_000).optional(),
  startsOn: localDateSchema.nullable().optional(),
  endsOn: localDateSchema.nullable().optional(),
  isActive: z.boolean().optional(),
  featured: z.boolean().optional(),
};
const createAppointmentBody = z.strictObject(appointmentFields);
const updateAppointmentBody = z.strictObject({
  designation: safeText(150),
  academicProgram: optionalText(100),
  teamGroup: z.enum(['president', 'executive', 'leads', 'coordinators', 'other']),
  responsibilities: z.array(safeText(300)).max(30),
  displayOrder: z.number().int().min(0).max(10_000),
  startsOn: localDateSchema.nullable(),
  endsOn: localDateSchema.nullable(),
  isActive: z.boolean(),
  featured: z.boolean(),
  version: z.number().int().min(0),
}).partial();

export function adminTeamAppointmentRoutes(browserAuth, origins) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('team:read'), async (req, res) => {
    const q = paginationQuery.extend({
      academicSession: objectId.optional(),
      member: objectId.optional(),
      teamGroup: z.enum(['president', 'executive', 'leads', 'coordinators', 'other']).optional(),
      isActive: z.enum(['true', 'false']).optional(),
    }).parse(req.query);
    const filter = {};
    if (q.academicSession) filter.academicSession = q.academicSession;
    if (q.member) filter.member = q.member;
    if (q.teamGroup) filter.teamGroup = q.teamGroup;
    if (q.isActive) filter.isActive = q.isActive === 'true';

    const { items, pagination } = await listPaginated(TeamAppointment, filter, {
      page: q.page, limit: q.limit, sort: { displayOrder: 1, _id: 1 },
    });
    return sendPaginated(res, items, pagination);
  });

  router.post('/', ...guards.mutate('team:manage', createAppointmentBody), async (req, res) => {
    const doc = await adminTransaction(async (session) => {
      await assertDocumentExists(TeamMember, req.input.member, 'team member', { session });
      await assertDocumentExists(AcademicSession, req.input.academicSession, 'academic session', { session });
      const created = new TeamAppointment({
        ...req.input,
        createdBy: req.auth.account._id,
        updatedBy: req.auth.account._id,
      });
      await created.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.APPOINTMENT_CREATE,
        actor: req.auth.account._id,
        targetType: 'teamAppointment',
        targetId: created._id,
        requestId: req.id,
        summary: { slug: created.roleKey },
      }, session);
      return created.toObject();
    });
    return sendSuccess(res, doc, 201);
  });

  router.get('/:id', ...guards.read('team:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await TeamAppointment.findById(id).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Team appointment not found.');
    return sendSuccess(res, doc);
  });

  router.patch('/:id', ...guards.mutate('team:manage', updateAppointmentBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await adminTransaction(async (session) => {
      const target = await TeamAppointment.findById(id).session(session);
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Team appointment not found.');
      assertExpectedVersion(target, version);
      const changedFields = Object.keys(data);
      for (const key of changedFields) target.set(key, data[key]);
      target.updatedBy = req.auth.account._id;
      await target.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.APPOINTMENT_UPDATE,
        actor: req.auth.account._id,
        targetType: 'teamAppointment',
        targetId: target._id,
        requestId: req.id,
        summary: { slug: target.roleKey, changedFields },
      }, session);
      return target.toObject();
    });
    return sendSuccess(res, doc);
  });

  router.delete('/:id', ...guards.mutate('team:manage', versionBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const result = await adminTransaction(async (session) => {
      const target = await TeamAppointment.findById(id).session(session);
      if (!target) throw new ApiError(404, 'NOT_FOUND', 'Team appointment not found.');
      assertExpectedVersion(target, req.input.version);
      await target.deleteOne({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.APPOINTMENT_DELETE,
        actor: req.auth.account._id,
        targetType: 'teamAppointment',
        targetId: target._id,
        requestId: req.id,
        summary: { slug: target.roleKey },
      }, session);
      return { deleted: true, id: target._id };
    });
    return sendSuccess(res, result);
  });

  return router;
}
