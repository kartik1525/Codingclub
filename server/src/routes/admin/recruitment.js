import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireTrustedOrigin } from '../../middleware/authentication.js';
import { AcademicSession } from '../../models/academic-session.js';
import { Administrator } from '../../models/administrator.js';
import { ApplicationReview, RECOMMENDATIONS } from '../../models/application-review.js';
import { AUDIT_ACTIONS } from '../../models/audit-log.js';
import { Event } from '../../models/event.js';
import { ASSIGNMENT_SOURCES, ASSIGNMENT_STATUSES, EventVolunteerAssignment } from '../../models/event-volunteer-assignment.js';
import { APPLICATION_STATUSES, INTERVIEW_MODES, INTERVIEW_STATUSES, RecruitmentApplication } from '../../models/recruitment-application.js';
import { FORM_FIELD_TYPES, RECRUITMENT_TYPES, RecruitmentDrive } from '../../models/recruitment-drive.js';
import { REVIEWER_CAPABILITIES, RecruitmentReviewerAssignment } from '../../models/recruitment-reviewer.js';
import { VOLUNTEER_STATUSES, VolunteerProfile } from '../../models/volunteer-profile.js';
import { adminTransaction } from '../../services/admin-transaction.js';
import { recordAudit } from '../../services/audit.js';
import { assertExpectedVersion, listPaginated } from '../../services/content-lifecycle.js';
import {
  approveRecruitmentApplication,
  assertTransitionAllowed,
  buildCsv,
  computeEvaluationScores,
  deriveDriveAvailability,
  getAccessibleDriveIds,
  recalculateApplicationAggregateScore,
  resolveDriveReviewerAccess,
} from '../../services/recruitment.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import { validateBody } from '../../validators/auth.js';
import { isoDateSchema, objectId, optionalText, paginationQuery, safeText, sanitizeSearchRegex, slugSchema } from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const positionSchema = z.strictObject({
  key: slugSchema,
  title: safeText(120),
  description: optionalText(600),
  department: optionalText(80),
  capacity: z.number().int().min(1).max(500).nullable().optional(),
});

const formFieldSchema = z.strictObject({
  key: slugSchema,
  label: safeText(150),
  type: z.enum(FORM_FIELD_TYPES),
  helpText: optionalText(300),
  required: z.boolean().default(false),
  options: z.array(safeText(120)).max(40).default([]),
  minLength: z.number().int().min(0).max(5000).nullable().optional(),
  maxLength: z.number().int().min(1).max(5000).nullable().optional(),
  minValue: z.number().nullable().optional(),
  maxValue: z.number().nullable().optional(),
  displayOrder: z.number().int().min(0).max(1000).default(0),
});

const criterionSchema = z.strictObject({
  key: slugSchema,
  name: safeText(120),
  description: optionalText(400),
  maxScore: z.number().int().min(1).max(100).default(10),
  weight: z.number().min(0.1).max(10).default(1),
});

const driveFields = {
  title: safeText(180),
  description: optionalText(4000),
  recruitmentType: z.enum(RECRUITMENT_TYPES),
  academicSession: objectId.nullable().optional(),
  event: objectId.nullable().optional(),
  opensAt: isoDateSchema.nullable().optional(),
  closesAt: isoDateSchema.nullable().optional(),
  eligibility: optionalText(1500),
  positions: z.array(positionSchema).max(30).optional(),
  technicalAreas: z.array(safeText(80)).max(20).optional(),
  intakeCapacity: z.number().int().min(1).max(5000).nullable().optional(),
  instructions: optionalText(3000),
  formFields: z.array(formFieldSchema).max(40).optional(),
  evaluationCriteria: z.array(criterionSchema).max(20).optional(),
};

const createDriveBody = z.strictObject({ ...driveFields, slug: slugSchema });
const updateDriveBody = z.strictObject({ ...driveFields, version: z.number().int().min(0).optional() }).partial();

const reviewerAssignBody = z.strictObject({
  administrator: objectId,
  roleLabel: optionalText(80),
  capabilities: z.array(z.enum(REVIEWER_CAPABILITIES)).min(1).max(10),
  isActive: z.boolean().default(true),
});

const statusChangeBody = z.strictObject({
  status: z.enum(['under_review', 'shortlisted', 'interview_scheduled', 'waitlisted', 'rejected', 'withdrawn']),
  internalNote: optionalText(1500),
  applicantMessage: optionalText(1000),
});

const interviewBody = z.strictObject({
  scheduledDate: safeText(20),
  scheduledTime: safeText(20),
  mode: z.enum(INTERVIEW_MODES),
  locationOrLink: optionalText(400),
  interviewers: z.array(objectId).max(10).default([]),
  status: z.enum(INTERVIEW_STATUSES).default('scheduled'),
  notes: optionalText(2000),
});

const evaluateBody = z.strictObject({
  scores: z.array(z.strictObject({
    criterionKey: slugSchema,
    score: z.number().min(0).max(100),
    comment: optionalText(800),
  })).max(20).default([]),
  overallComment: optionalText(2500),
  recommendation: z.enum(RECOMMENDATIONS).default('neutral'),
});

const approveBody = z.strictObject({
  summary: optionalText(1500),
  internalNote: optionalText(1500),
  applicantMessage: optionalText(1000),
  responsibility: optionalText(140),
});

const volunteerUpdateBody = z.strictObject({
  status: z.enum(VOLUNTEER_STATUSES).optional(),
  skills: z.array(safeText(80)).max(30).optional(),
  preferredResponsibilities: z.array(safeText(120)).max(15).optional(),
  availability: optionalText(500),
  internalNotes: optionalText(2000),
  version: z.number().int().min(0).optional(),
});

const assignVolunteerToEventBody = z.strictObject({
  event: objectId,
  responsibility: safeText(140),
  coordinator: objectId.nullable().optional(),
  notes: optionalText(1200),
});

const createEventVolunteerBody = z.strictObject({
  event: objectId,
  volunteerProfile: objectId.nullable().optional(),
  participantEmail: z.string().trim().email().max(180).optional(),
  participantName: safeText(140).optional(),
  assignmentSource: z.enum(ASSIGNMENT_SOURCES).default('manual'),
  responsibility: safeText(140),
  coordinator: objectId.nullable().optional(),
  notes: optionalText(1200),
});

const updateEventVolunteerBody = z.strictObject({
  status: z.enum(ASSIGNMENT_STATUSES).optional(),
  responsibility: safeText(140).optional(),
  coordinator: objectId.nullable().optional(),
  notes: optionalText(1200),
  version: z.number().int().min(0).optional(),
});

const STATUS_CAPABILITY = {
  under_review: 'review',
  shortlisted: 'shortlist',
  interview_scheduled: 'interview',
  waitlisted: 'shortlist',
  rejected: 'decide',
  withdrawn: 'decide',
};

export function adminRecruitmentModuleRoutes(browserAuth, origins) {
  const router = Router();
  const auth = requireAuth(browserAuth);
  const csrf = [requireTrustedOrigin(origins), browserAuth.requireSessionCsrf];
  const guards = createAdminGuards(browserAuth, origins);

  // 1. Bounded Recruitment Summary
  router.get('/recruitment/summary', auth, async (req, res) => {
    const accessibleDriveIds = await getAccessibleDriveIds(req.auth, 'view', 'recruitment:read');
    const driveFilter = { deletedAt: null, ...(accessibleDriveIds ? { _id: { $in: accessibleDriveIds } } : {}) };
    const appFilter = accessibleDriveIds ? { drive: { $in: accessibleDriveIds } } : {};

    const [drives, appByType, appByStatus, activeVolunteers, eventAssignments] = await Promise.all([
      RecruitmentDrive.find(driveFilter).select('title slug recruitmentType publicationStatus recruitmentStatus opensAt closesAt').lean(),
      RecruitmentApplication.aggregate([{ $match: appFilter }, { $group: { _id: '$recruitmentType', count: { $sum: 1 } } }]),
      RecruitmentApplication.aggregate([{ $match: appFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      VolunteerProfile.countDocuments({ status: 'active' }),
      EventVolunteerAssignment.countDocuments({ status: { $in: ['assigned', 'confirmed'] } }),
    ]);

    const now = new Date();
    const enrichedDrives = drives.map(d => ({ ...d, ...deriveDriveAvailability(d, now) }));
    const openDrives = enrichedDrives.filter(d => d.effectiveStatus === 'open');
    const upcomingDeadlines = openDrives
      .filter(d => d.closesAt)
      .sort((a, b) => new Date(a.closesAt) - new Date(b.closesAt))
      .slice(0, 5);

    const byType = Object.fromEntries(appByType.map(r => [r._id, r.count]));
    const byStatus = Object.fromEntries(appByStatus.map(r => [r._id, r.count]));

    sendSuccess(res, {
      activeDrives: openDrives.length,
      totalDrives: enrichedDrives.length,
      applicationsByType: {
        CORE_TEAM: byType.CORE_TEAM ?? 0,
        PERMANENT_VOLUNTEER: byType.PERMANENT_VOLUNTEER ?? 0,
        EVENT_VOLUNTEER: byType.EVENT_VOLUNTEER ?? 0,
      },
      applicationsByStatus: {
        submitted: byStatus.submitted ?? 0,
        under_review: byStatus.under_review ?? 0,
        shortlisted: byStatus.shortlisted ?? 0,
        interview_scheduled: byStatus.interview_scheduled ?? 0,
        waitlisted: byStatus.waitlisted ?? 0,
        approved: byStatus.approved ?? 0,
        rejected: byStatus.rejected ?? 0,
      },
      awaitingReview: (byStatus.submitted ?? 0) + (byStatus.under_review ?? 0),
      activeVolunteers,
      activeEventAssignments: eventAssignments,
      upcomingDeadlines,
    });
  });

  // 2. Recruitment Drives
  router.get('/recruitment-drives', auth, async (req, res) => {
    const q = paginationQuery.extend({
      recruitmentType: z.enum(RECRUITMENT_TYPES).optional(),
      publicationStatus: z.enum(['draft', 'published', 'archived']).optional(),
      event: objectId.optional(),
    }).parse(req.query);

    const accessibleDriveIds = await getAccessibleDriveIds(req.auth, 'view', 'recruitment:read');
    const filter = { deletedAt: null };
    if (accessibleDriveIds) filter._id = { $in: accessibleDriveIds };
    if (q.recruitmentType) filter.recruitmentType = q.recruitmentType;
    if (q.publicationStatus) filter.publicationStatus = q.publicationStatus;
    if (q.event) filter.event = q.event;
    if (q.search) {
      const rx = sanitizeSearchRegex(q.search);
      filter.$or = [{ title: rx }, { slug: rx }];
    }

    const result = await listPaginated(RecruitmentDrive, filter, { page: q.page, limit: q.limit });
    const now = new Date();
    sendPaginated(res, result.items.map(d => ({ ...d, ...deriveDriveAvailability(d, now) })), result.pagination);
  });

  router.post('/recruitment-drives', ...guards.mutate('recruitment:manage', createDriveBody), async (req, res) => {
    const data = req.body;
    if (data.event) {
      const ev = await Event.findOne({ _id: data.event, deletedAt: null }).select('_id').lean();
      if (!ev) throw new ApiError(404, 'NOT_FOUND', 'Associated event not found.');
    }
    if (data.academicSession) {
      const sess = await AcademicSession.findById(data.academicSession).select('_id').lean();
      if (!sess) throw new ApiError(404, 'NOT_FOUND', 'Academic session not found.');
    }
    const created = await adminTransaction(async (session) => {
      const doc = new RecruitmentDrive({
        ...data,
        publicationStatus: 'draft',
        recruitmentStatus: 'draft',
        createdBy: req.auth.account._id,
        updatedBy: req.auth.account._id,
      });
      await doc.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.RECRUITMENT_CREATE,
        actor: req.auth.account._id,
        targetType: 'recruitmentDrive',
        targetId: doc._id,
        requestId: req.requestId,
        summary: { contentType: doc.recruitmentType, slug: doc.slug },
      }, session);
      return doc.toObject();
    });
    sendSuccess(res, created, 201);
  });

  router.get('/recruitment-drives/:id', auth, async (req, res) => {
    const id = objectId.parse(req.params.id);
    await resolveDriveReviewerAccess({ auth: req.auth, driveId: id, capability: 'view', globalPermission: 'recruitment:read' });
    const doc = await RecruitmentDrive.findOne({ _id: id, deletedAt: null })
      .populate('event', 'slug title')
      .populate('academicSession', 'name slug')
      .lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
    sendSuccess(res, { ...doc, ...deriveDriveAvailability(doc) });
  });

  router.patch('/recruitment-drives/:id', ...guards.mutate('recruitment:manage', updateDriveBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.body;
    const updated = await adminTransaction(async (session) => {
      const doc = await RecruitmentDrive.findOne({ _id: id, deletedAt: null }).session(session);
      if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
      assertExpectedVersion(doc, version);
      if (data.formFields) doc.formVersion = (doc.formVersion ?? 1) + 1;
      if (data.evaluationCriteria) doc.evaluationCriteriaVersion = (doc.evaluationCriteriaVersion ?? 1) + 1;
      for (const [k, v] of Object.entries(data)) doc.set(k, v);
      doc.updatedBy = req.auth.account._id;
      await doc.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.RECRUITMENT_UPDATE,
        actor: req.auth.account._id,
        targetType: 'recruitmentDrive',
        targetId: doc._id,
        requestId: req.requestId,
        summary: { contentType: doc.recruitmentType, slug: doc.slug },
      }, session);
      return doc.toObject();
    });
    sendSuccess(res, { ...updated, ...deriveDriveAvailability(updated) });
  });

  router.post('/recruitment-drives/:id/publish', ...guards.mutate('recruitment:publish'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const drive = await RecruitmentDrive.findOne({ _id: id, deletedAt: null }).session(session);
      if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
      assertExpectedVersion(drive, req.body?.version);
      drive.publicationStatus = 'published';
      drive.publishedAt = new Date();
      drive.closedAt = null;
      drive.recruitmentStatus = drive.opensAt && new Date(drive.opensAt) > new Date() ? 'scheduled' : 'open';
      drive.updatedBy = req.auth.account._id;
      await drive.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.RECRUITMENT_PUBLISH,
        actor: req.auth.account._id,
        targetType: 'recruitmentDrive',
        targetId: drive._id,
        requestId: req.requestId,
        summary: { contentType: drive.recruitmentType, slug: drive.slug },
      }, session);
      return drive.toObject();
    });
    sendSuccess(res, { ...doc, ...deriveDriveAvailability(doc) });
  });

  router.post('/recruitment-drives/:id/close', ...guards.mutate('recruitment:manage'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const drive = await RecruitmentDrive.findOne({ _id: id, deletedAt: null }).session(session);
      if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
      drive.recruitmentStatus = 'closed';
      drive.closedAt = new Date();
      drive.updatedBy = req.auth.account._id;
      await drive.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.RECRUITMENT_CLOSE,
        actor: req.auth.account._id,
        targetType: 'recruitmentDrive',
        targetId: drive._id,
        requestId: req.requestId,
        summary: { contentType: drive.recruitmentType, slug: drive.slug },
      }, session);
      return drive.toObject();
    });
    sendSuccess(res, { ...doc, ...deriveDriveAvailability(doc) });
  });

  router.post('/recruitment-drives/:id/archive', ...guards.mutate('recruitment:manage'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const drive = await RecruitmentDrive.findOne({ _id: id, deletedAt: null }).session(session);
      if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
      drive.publicationStatus = 'archived';
      drive.recruitmentStatus = 'archived';
      drive.updatedBy = req.auth.account._id;
      await drive.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.RECRUITMENT_ARCHIVE,
        actor: req.auth.account._id,
        targetType: 'recruitmentDrive',
        targetId: drive._id,
        requestId: req.requestId,
        summary: { contentType: drive.recruitmentType, slug: drive.slug },
      }, session);
      return drive.toObject();
    });
    sendSuccess(res, { ...doc, ...deriveDriveAvailability(doc) });
  });

  // Reviewer assignments per drive
  router.get('/recruitment-drives/:id/reviewers', ...guards.read('recruitment:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const rows = await RecruitmentReviewerAssignment.find({ drive: id })
      .populate('administrator', 'fullName email role status')
      .lean();
    sendSuccess(res, rows);
  });

  router.post('/recruitment-drives/:id/reviewers', ...guards.mutate('recruitment:assign-reviewers', reviewerAssignBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const [drive, admin] = await Promise.all([
      RecruitmentDrive.findOne({ _id: id, deletedAt: null }).select('_id slug').lean(),
      Administrator.findOne({ _id: req.body.administrator, status: 'active' }).select('_id fullName email role').lean(),
    ]);
    if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
    if (!admin) throw new ApiError(404, 'NOT_FOUND', 'Active administrator not found.');

    const assignment = await RecruitmentReviewerAssignment.findOneAndUpdate(
      { drive: id, administrator: req.body.administrator },
      {
        $set: {
          roleLabel: req.body.roleLabel ?? null,
          capabilities: req.body.capabilities,
          isActive: req.body.isActive,
          assignedBy: req.auth.account._id,
        },
      },
      { upsert: true, new: true, runValidators: true },
    ).populate('administrator', 'fullName email role status').lean();

    await recordAudit({
      action: AUDIT_ACTIONS.RECRUITMENT_ASSIGN_REVIEWER,
      actor: req.auth.account._id,
      targetType: 'recruitmentDrive',
      targetId: id,
      requestId: req.requestId,
      summary: { slug: drive.slug },
    }).catch(() => {});

    sendSuccess(res, assignment, 201);
  });

  router.delete('/recruitment-drives/:id/reviewers/:assignmentId', ...guards.mutate('recruitment:assign-reviewers'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const assignmentId = objectId.parse(req.params.assignmentId);
    const removed = await RecruitmentReviewerAssignment.findOneAndDelete({ _id: assignmentId, drive: id }).lean();
    if (!removed) throw new ApiError(404, 'NOT_FOUND', 'Reviewer assignment not found.');
    sendSuccess(res, { removed: true });
  });

  // 3. Applications & Scoped Reviews
  router.get('/recruitment-applications', auth, async (req, res) => {
    const q = paginationQuery.extend({
      drive: objectId.optional(),
      recruitmentType: z.enum(RECRUITMENT_TYPES).optional(),
      status: z.enum(APPLICATION_STATUSES).optional(),
      event: objectId.optional(),
      academicSession: objectId.optional(),
      position: safeText(120).optional(),
    }).parse(req.query);

    const accessibleDriveIds = await getAccessibleDriveIds(req.auth, 'view', 'applications:read');
    if (accessibleDriveIds && accessibleDriveIds.length === 0) {
      return sendPaginated(res, [], { page: q.page, limit: q.limit, total: 0, totalPages: 0 });
    }

    const filter = {};
    if (accessibleDriveIds) filter.drive = { $in: accessibleDriveIds };
    if (q.drive) {
      if (accessibleDriveIds && !accessibleDriveIds.some(d => String(d) === q.drive)) {
        throw new ApiError(403, 'FORBIDDEN', 'You are not assigned to this recruitment drive.');
      }
      filter.drive = q.drive;
    }
    if (q.recruitmentType) filter.recruitmentType = q.recruitmentType;
    if (q.status) filter.status = q.status;
    if (q.event) filter.event = q.event;
    if (q.academicSession) filter.academicSession = q.academicSession;
    if (q.position) filter.preferredPositions = q.position;
    if (q.search) {
      const rx = sanitizeSearchRegex(q.search);
      filter.$or = [{ referenceNumber: rx }, { 'applicant.fullName': rx }, { 'applicant.email': rx }];
    }

    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
      RecruitmentApplication.find(filter)
        .select('referenceNumber drive recruitmentType academicSession event applicant.fullName applicant.email preferredPositions status aggregateScore submittedAt')
        .populate('drive', 'title slug')
        .sort({ submittedAt: -1, _id: -1 })
        .skip(skip)
        .limit(q.limit)
        .lean(),
      RecruitmentApplication.countDocuments(filter),
    ]);
    sendPaginated(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  });

  router.get('/recruitment-applications/export', auth, async (req, res) => {
    const driveId = req.query.drive ? objectId.parse(req.query.drive) : null;
    if (driveId) {
      await resolveDriveReviewerAccess({ auth: req.auth, driveId, capability: 'export', globalPermission: 'applications:export' });
    } else {
      await resolveDriveReviewerAccess({ auth: req.auth, driveId: null, capability: 'export', globalPermission: 'applications:export' });
    }

    const filter = {};
    if (driveId) filter.drive = driveId;
    if (typeof req.query.status === 'string' && APPLICATION_STATUSES.includes(req.query.status)) filter.status = req.query.status;

    const rows = await RecruitmentApplication.find(filter)
      .select('referenceNumber recruitmentType status applicant.fullName applicant.email applicant.institution applicant.course applicant.branch applicant.academicYear preferredPositions aggregateScore submittedAt')
      .sort({ submittedAt: -1 })
      .limit(2000)
      .lean();

    await recordAudit({
      action: AUDIT_ACTIONS.APPLICATION_EXPORT,
      actor: req.auth.account._id,
      targetType: 'recruitmentApplication',
      requestId: req.requestId,
      summary: { sessionCount: rows.length },
    }).catch(() => {});

    const csv = buildCsv(
      [
        { key: 'referenceNumber', label: 'Reference' },
        { key: 'recruitmentType', label: 'Type' },
        { key: 'status', label: 'Status' },
        { key: 'fullName', label: 'Applicant Name' },
        { key: 'email', label: 'Email' },
        { key: 'institution', label: 'Institution' },
        { key: 'course', label: 'Course' },
        { key: 'branch', label: 'Branch' },
        { key: 'academicYear', label: 'Academic Year' },
        { key: 'preferredPositions', label: 'Preferred Positions' },
        { key: 'averageScore', label: 'Average Score' },
        { key: 'submittedAt', label: 'Submitted At' },
      ],
      rows.map(r => ({
        referenceNumber: r.referenceNumber,
        recruitmentType: r.recruitmentType,
        status: r.status,
        fullName: r.applicant?.fullName,
        email: r.applicant?.email,
        institution: r.applicant?.institution,
        course: r.applicant?.course,
        branch: r.applicant?.branch,
        academicYear: r.applicant?.academicYear,
        preferredPositions: r.preferredPositions ?? [],
        averageScore: r.aggregateScore?.averageScore ?? 0,
        submittedAt: r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
      })),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="recruitment-applications.csv"');
    res.send(csv);
  });

  router.get('/recruitment-applications/:id', auth, async (req, res) => {
    const id = objectId.parse(req.params.id);
    const app = await RecruitmentApplication.findById(id)
      .populate('drive', 'title slug recruitmentType evaluationCriteria evaluationCriteriaVersion intakeCapacity')
      .populate('event', 'slug title')
      .populate('academicSession', 'name slug')
      .lean();
    if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    await resolveDriveReviewerAccess({
      auth: req.auth,
      driveId: app.drive?._id ?? app.drive,
      capability: 'view',
      globalPermission: 'applications:read',
    });

    const reviews = await ApplicationReview.find({ application: id })
      .populate('reviewer', 'fullName email role')
      .sort({ submittedAt: -1 })
      .lean();

    sendSuccess(res, { application: app, reviews });
  });

  router.post('/recruitment-applications/:id/status', auth, ...csrf, validateBody(statusChangeBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const app = await RecruitmentApplication.findById(id);
    if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    const capability = STATUS_CAPABILITY[req.body.status] ?? 'review';
    const globalPerm = `applications:${capability === 'shortlist' ? 'shortlist' : capability === 'interview' ? 'interview' : capability === 'decide' ? 'decide' : 'review'}`;
    await resolveDriveReviewerAccess({ auth: req.auth, driveId: app.drive, capability, globalPermission: globalPerm });

    assertTransitionAllowed(app.status, req.body.status);
    const prevStatus = app.status;
    app.status = req.body.status;
    if (req.body.status === 'rejected') {
      app.decision = {
        decidedBy: req.auth.account._id,
        decidedAt: new Date(),
        outcome: 'rejected',
        summary: req.body.internalNote ?? null,
      };
    }
    app.statusHistory.push({
      fromStatus: prevStatus,
      toStatus: req.body.status,
      actor: req.auth.account._id,
      changedAt: new Date(),
      internalNote: req.body.internalNote ?? null,
      applicantMessage: req.body.applicantMessage ?? null,
    });
    await app.save();

    const auditMap = {
      under_review: AUDIT_ACTIONS.APPLICATION_REVIEW,
      shortlisted: AUDIT_ACTIONS.APPLICATION_SHORTLIST,
      interview_scheduled: AUDIT_ACTIONS.APPLICATION_INTERVIEW,
      waitlisted: AUDIT_ACTIONS.APPLICATION_WAITLIST,
      rejected: AUDIT_ACTIONS.APPLICATION_REJECT,
      withdrawn: AUDIT_ACTIONS.APPLICATION_WITHDRAW,
    };
    await recordAudit({
      action: auditMap[req.body.status] ?? AUDIT_ACTIONS.APPLICATION_REVIEW,
      actor: req.auth.account._id,
      targetType: 'recruitmentApplication',
      targetId: app._id,
      requestId: req.requestId,
      summary: { slug: app.referenceNumber },
    }).catch(() => {});

    sendSuccess(res, app.toObject());
  });

  router.post('/recruitment-applications/:id/interview', auth, ...csrf, validateBody(interviewBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const app = await RecruitmentApplication.findById(id);
    if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    await resolveDriveReviewerAccess({ auth: req.auth, driveId: app.drive, capability: 'interview', globalPermission: 'applications:interview' });

    if (['approved', 'rejected', 'withdrawn'].includes(app.status)) {
      throw new ApiError(409, 'INVALID_STATUS_TRANSITION', 'Cannot schedule interview for finalized application.');
    }
    const prevStatus = app.status;
    app.interview = req.body;
    if (app.status !== 'interview_scheduled' && req.body.status === 'scheduled') {
      app.status = 'interview_scheduled';
      app.statusHistory.push({
        fromStatus: prevStatus,
        toStatus: 'interview_scheduled',
        actor: req.auth.account._id,
        changedAt: new Date(),
        internalNote: `Interview scheduled (${req.body.mode})`,
      });
    }
    await app.save();

    await recordAudit({
      action: AUDIT_ACTIONS.APPLICATION_INTERVIEW,
      actor: req.auth.account._id,
      targetType: 'recruitmentApplication',
      targetId: app._id,
      requestId: req.requestId,
      summary: { slug: app.referenceNumber },
    }).catch(() => {});

    sendSuccess(res, app.toObject());
  });

  router.post('/recruitment-applications/:id/evaluate', auth, ...csrf, validateBody(evaluateBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const app = await RecruitmentApplication.findById(id).lean();
    if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    await resolveDriveReviewerAccess({ auth: req.auth, driveId: app.drive, capability: 'evaluate', globalPermission: 'applications:review' });

    const drive = await RecruitmentDrive.findById(app.drive).lean();
    const computed = computeEvaluationScores(drive?.evaluationCriteria ?? [], req.body.scores);

    const review = await ApplicationReview.findOneAndUpdate(
      { application: id, reviewer: req.auth.account._id },
      {
        $set: {
          drive: app.drive,
          criteriaVersion: drive?.evaluationCriteriaVersion ?? 1,
          scores: computed.scores,
          totalWeightedScore: computed.totalWeightedScore,
          maxPossibleScore: computed.maxPossibleScore,
          overallComment: req.body.overallComment ?? null,
          recommendation: req.body.recommendation,
          submittedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true },
    ).populate('reviewer', 'fullName email role').lean();

    const aggregateScore = await recalculateApplicationAggregateScore(id);

    await recordAudit({
      action: AUDIT_ACTIONS.APPLICATION_EVALUATE,
      actor: req.auth.account._id,
      targetType: 'recruitmentApplication',
      targetId: id,
      requestId: req.requestId,
      summary: { slug: app.referenceNumber },
    }).catch(() => {});

    sendSuccess(res, { review, aggregateScore });
  });

  router.post('/recruitment-applications/:id/approve', auth, ...csrf, validateBody(approveBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const existing = await RecruitmentApplication.findById(id).select('drive').lean();
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    await resolveDriveReviewerAccess({ auth: req.auth, driveId: existing.drive, capability: 'decide', globalPermission: 'applications:decide' });

    const approved = await approveRecruitmentApplication({
      applicationId: id,
      auth: req.auth,
      requestId: req.requestId,
      ...req.body,
    });
    sendSuccess(res, approved);
  });

  // 4. Permanent Volunteers
  router.get('/volunteers', ...guards.read('volunteers:read'), async (req, res) => {
    const q = paginationQuery.extend({
      status: z.enum(VOLUNTEER_STATUSES).optional(),
      skill: safeText(80).optional(),
      responsibility: safeText(120).optional(),
      academicSession: objectId.optional(),
    }).parse(req.query);

    const filter = {};
    if (q.status) filter.status = q.status;
    if (q.skill) filter.skills = q.skill;
    if (q.responsibility) filter.preferredResponsibilities = q.responsibility;
    if (q.academicSession) filter.academicSessions = q.academicSession;
    if (q.search) {
      const rx = sanitizeSearchRegex(q.search);
      filter.$or = [{ fullName: rx }, { email: rx }, { volunteerCode: rx }];
    }

    const result = await listPaginated(VolunteerProfile, filter, { page: q.page, limit: q.limit });
    sendPaginated(res, result.items, result.pagination);
  });

  router.get('/volunteers/export', ...guards.read('volunteers:read'), async (req, res) => {
    await resolveDriveReviewerAccess({ auth: req.auth, driveId: null, capability: 'export', globalPermission: 'applications:export' });
    const rows = await VolunteerProfile.find().sort({ joinedAt: -1 }).limit(2000).lean();
    await recordAudit({
      action: AUDIT_ACTIONS.VOLUNTEER_EXPORT,
      actor: req.auth.account._id,
      targetType: 'volunteerProfile',
      requestId: req.requestId,
      summary: { sessionCount: rows.length },
    }).catch(() => {});

    const csv = buildCsv(
      [
        { key: 'volunteerCode', label: 'Volunteer Code' },
        { key: 'fullName', label: 'Full Name' },
        { key: 'email', label: 'Email' },
        { key: 'status', label: 'Status' },
        { key: 'skills', label: 'Skills' },
        { key: 'preferredResponsibilities', label: 'Preferred Responsibilities' },
        { key: 'joinedAt', label: 'Joined At' },
      ],
      rows.map(v => ({
        volunteerCode: v.volunteerCode,
        fullName: v.fullName,
        email: v.email,
        status: v.status,
        skills: v.skills ?? [],
        preferredResponsibilities: v.preferredResponsibilities ?? [],
        joinedAt: v.joinedAt ? new Date(v.joinedAt).toISOString() : '',
      })),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="permanent-volunteers.csv"');
    res.send(csv);
  });

  router.get('/volunteers/:id', ...guards.read('volunteers:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const profile = await VolunteerProfile.findById(id).populate('academicSessions', 'name slug').lean();
    if (!profile) throw new ApiError(404, 'NOT_FOUND', 'Volunteer profile not found.');
    const assignments = await EventVolunteerAssignment.find({ volunteerProfile: id })
      .populate('event', 'slug title schedule')
      .sort({ assignedAt: -1 })
      .lean();
    sendSuccess(res, { profile, assignments });
  });

  router.patch('/volunteers/:id', ...guards.mutate('volunteers:manage', volunteerUpdateBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.body;
    const updated = await adminTransaction(async (session) => {
      const doc = await VolunteerProfile.findById(id).session(session);
      if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Volunteer profile not found.');
      assertExpectedVersion(doc, version);
      for (const [k, v] of Object.entries(data)) doc.set(k, v);
      doc.updatedBy = req.auth.account._id;
      await doc.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.VOLUNTEER_UPDATE,
        actor: req.auth.account._id,
        targetType: 'volunteerProfile',
        targetId: doc._id,
        requestId: req.requestId,
        summary: { slug: doc.volunteerCode },
      }, session);
      return doc.toObject();
    });
    sendSuccess(res, updated);
  });

  router.post('/volunteers/:id/assign-event', ...guards.mutate('volunteers:assign', assignVolunteerToEventBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const [volunteer, event] = await Promise.all([
      VolunteerProfile.findById(id).lean(),
      Event.findOne({ _id: req.body.event, deletedAt: null }).select('_id title').lean(),
    ]);
    if (!volunteer) throw new ApiError(404, 'NOT_FOUND', 'Volunteer profile not found.');
    if (volunteer.status !== 'active') throw new ApiError(409, 'VOLUNTEER_INACTIVE', 'Only active permanent volunteers can be assigned.');
    if (!event) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const assignment = await EventVolunteerAssignment.create({
      event: event._id,
      volunteerProfile: volunteer._id,
      participantEmail: volunteer.normalizedEmail,
      participantName: volunteer.fullName,
      assignmentSource: 'permanent_pool',
      responsibility: req.body.responsibility,
      coordinator: req.body.coordinator ?? null,
      status: 'assigned',
      assignedBy: req.auth.account._id,
      notes: req.body.notes ?? null,
    });

    await recordAudit({
      action: AUDIT_ACTIONS.EVENT_VOLUNTEER_ASSIGN,
      actor: req.auth.account._id,
      targetType: 'eventVolunteerAssignment',
      targetId: assignment._id,
      requestId: req.requestId,
      summary: { slug: volunteer.volunteerCode },
    }).catch(() => {});

    sendSuccess(res, assignment.toObject(), 201);
  });

  // 5. Event Volunteer Assignments
  router.get('/event-volunteers', ...guards.read('event-volunteers:read'), async (req, res) => {
    const q = paginationQuery.extend({
      event: objectId.optional(),
      status: z.enum(ASSIGNMENT_STATUSES).optional(),
      assignmentSource: z.enum(ASSIGNMENT_SOURCES).optional(),
      responsibility: safeText(140).optional(),
    }).parse(req.query);

    const filter = {};
    if (q.event) filter.event = q.event;
    if (q.status) filter.status = q.status;
    if (q.assignmentSource) filter.assignmentSource = q.assignmentSource;
    if (q.responsibility) filter.responsibility = q.responsibility;
    if (q.search) {
      const rx = sanitizeSearchRegex(q.search);
      filter.$or = [{ participantName: rx }, { participantEmail: rx }, { responsibility: rx }];
    }

    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
      EventVolunteerAssignment.find(filter)
        .populate('event', 'slug title schedule')
        .populate('volunteerProfile', 'volunteerCode status')
        .populate('coordinator', 'fullName email')
        .sort({ assignedAt: -1 })
        .skip(skip)
        .limit(q.limit)
        .lean(),
      EventVolunteerAssignment.countDocuments(filter),
    ]);
    sendPaginated(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  });

  router.post('/event-volunteers', ...guards.mutate('event-volunteers:manage', createEventVolunteerBody), async (req, res) => {
    const data = req.body;
    const event = await Event.findOne({ _id: data.event, deletedAt: null }).select('_id').lean();
    if (!event) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    let email = data.participantEmail?.toLowerCase();
    let name = data.participantName;
    if (data.volunteerProfile) {
      const vol = await VolunteerProfile.findById(data.volunteerProfile).lean();
      if (!vol) throw new ApiError(404, 'NOT_FOUND', 'Volunteer profile not found.');
      email = vol.normalizedEmail;
      name = vol.fullName;
    }
    if (!email || !name) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Participant name and email (or volunteer profile) are required.');
    }

    const assignment = await EventVolunteerAssignment.create({
      event: data.event,
      volunteerProfile: data.volunteerProfile ?? null,
      participantEmail: email,
      participantName: name,
      assignmentSource: data.volunteerProfile ? 'permanent_pool' : data.assignmentSource,
      responsibility: data.responsibility,
      coordinator: data.coordinator ?? null,
      status: 'assigned',
      assignedBy: req.auth.account._id,
      notes: data.notes ?? null,
    });

    await recordAudit({
      action: AUDIT_ACTIONS.EVENT_VOLUNTEER_ASSIGN,
      actor: req.auth.account._id,
      targetType: 'eventVolunteerAssignment',
      targetId: assignment._id,
      requestId: req.requestId,
    }).catch(() => {});

    sendSuccess(res, assignment.toObject(), 201);
  });

  router.patch('/event-volunteers/:id', ...guards.mutate('event-volunteers:manage', updateEventVolunteerBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.body;
    const doc = await EventVolunteerAssignment.findById(id);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Event volunteer assignment not found.');
    assertExpectedVersion(doc, version);
    for (const [k, v] of Object.entries(data)) doc.set(k, v);
    if (data.status === 'completed' && !doc.completedAt) doc.completedAt = new Date();
    await doc.save();

    await recordAudit({
      action: data.status === 'cancelled' ? AUDIT_ACTIONS.EVENT_VOLUNTEER_CANCEL : AUDIT_ACTIONS.EVENT_VOLUNTEER_UPDATE,
      actor: req.auth.account._id,
      targetType: 'eventVolunteerAssignment',
      targetId: doc._id,
      requestId: req.requestId,
    }).catch(() => {});

    sendSuccess(res, doc.toObject());
  });

  return router;
}
