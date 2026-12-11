import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { Event } from '../models/event.js';
import { RecruitmentApplication } from '../models/recruitment-application.js';
import { RECRUITMENT_TYPES, RecruitmentDrive } from '../models/recruitment-drive.js';
import { SITE_SETTINGS_ID, SiteSettings } from '../models/site-settings.js';
import { recordAudit } from '../services/audit.js';
import {
  deriveDriveAvailability,
  generateApplicationReference,
  validateCustomAnswers,
} from '../services/recruitment.js';
import { ApiError, sendSuccess } from '../utils/api-response.js';
import { httpsUrl, optionalText, safeText, slugSchema } from '../validators/content.js';

const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many application submissions. Please try again later.' } },
});

const submitApplicationBody = z.strictObject({
  fullName: safeText(140),
  email: z.string().trim().email().max(180),
  phone: optionalText(24),
  institution: optionalText(180),
  rollNumber: optionalText(60),
  course: optionalText(100),
  branch: optionalText(100),
  academicYear: optionalText(40),
  graduationYear: z.number().int().min(2020).max(2040).nullable().optional(),
  githubUrl: httpsUrl.nullable().optional(),
  linkedinUrl: httpsUrl.nullable().optional(),
  portfolioUrl: httpsUrl.nullable().optional(),
  preferredPositions: z.array(safeText(120)).max(10).default([]),
  technicalInterests: z.array(safeText(80)).max(20).default([]),
  skills: z.array(safeText(80)).max(30).default([]),
  experience: optionalText(3000),
  motivation: optionalText(3000),
  availability: optionalText(500),
  customAnswers: z.record(z.string().max(80), z.unknown()).optional(),
  consentAcknowledged: z.literal(true, { errorMap: () => ({ message: 'Privacy consent acknowledgment is required.' }) }),
  privacyCharterVersion: optionalText(40),
});

function serializePublicDrive(drive, now = new Date()) {
  const { effectiveStatus, isAcceptingApplications } = deriveDriveAvailability(drive, now);
  return {
    id: String(drive._id),
    slug: drive.slug,
    title: drive.title,
    description: drive.description ?? null,
    recruitmentType: drive.recruitmentType,
    academicSession: drive.academicSession
      ? { id: String(drive.academicSession._id ?? drive.academicSession), name: drive.academicSession.name ?? null, slug: drive.academicSession.slug ?? null }
      : null,
    event: drive.event
      ? { id: String(drive.event._id ?? drive.event), slug: drive.event.slug ?? null, title: drive.event.title ?? null }
      : null,
    opensAt: drive.opensAt ?? null,
    closesAt: drive.closesAt ?? null,
    effectiveStatus,
    isAcceptingApplications,
    eligibility: drive.eligibility ?? null,
    positions: (drive.positions ?? []).map(p => ({
      key: p.key,
      title: p.title,
      description: p.description ?? null,
      department: p.department ?? null,
    })),
    technicalAreas: drive.technicalAreas ?? [],
    instructions: drive.instructions ?? null,
    formVersion: drive.formVersion ?? 1,
    formFields: [...(drive.formFields ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
  };
}

export function publicRecruitmentRoutes() {
  const router = Router();

  router.get('/recruitment', async (_req, res) => {
    const now = new Date();
    const [drives, settingsDoc] = await Promise.all([
      RecruitmentDrive.find({ publicationStatus: 'published', deletedAt: null })
        .populate('event', 'slug title')
        .populate('academicSession', 'name slug')
        .sort({ opensAt: -1, createdAt: -1 })
        .limit(30)
        .lean(),
      SiteSettings.findOne({ _id: SITE_SETTINGS_ID, publicationStatus: 'published', deletedAt: null })
        .populate('publishedRevision', 'snapshot')
        .lean(),
    ]);

    const serialized = drives.map(d => serializePublicDrive(d, now));
    const snap = settingsDoc?.publishedRevision?.snapshot;

    sendSuccess(res, {
      community: {
        whatsappUrl: snap?.whatsappUrl ?? null,
        officialEmail: snap?.officialEmail ?? null,
        noApplicationRequired: true,
      },
      drives: serialized,
      grouped: {
        coreTeam: serialized.filter(d => d.recruitmentType === 'CORE_TEAM'),
        permanentVolunteer: serialized.filter(d => d.recruitmentType === 'PERMANENT_VOLUNTEER'),
        eventVolunteer: serialized.filter(d => d.recruitmentType === 'EVENT_VOLUNTEER'),
      },
    });
  });

  router.get('/recruitment/drives', async (req, res) => {
    const now = new Date();
    const type = typeof req.query.type === 'string' && RECRUITMENT_TYPES.includes(req.query.type)
      ? req.query.type
      : null;

    const filter = { publicationStatus: 'published', deletedAt: null };
    if (type) filter.recruitmentType = type;

    const drives = await RecruitmentDrive.find(filter)
      .populate('event', 'slug title')
      .populate('academicSession', 'name slug')
      .sort({ opensAt: -1, createdAt: -1 })
      .limit(50)
      .lean();

    sendSuccess(res, drives.map(d => serializePublicDrive(d, now)));
  });

  router.get('/recruitment/drives/:slug', async (req, res) => {
    const parsedSlug = slugSchema.safeParse(req.params.slug);
    if (!parsedSlug.success) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');

    const drive = await RecruitmentDrive.findOne({
      slug: parsedSlug.data,
      publicationStatus: 'published',
      deletedAt: null,
    })
      .populate('event', 'slug title')
      .populate('academicSession', 'name slug')
      .lean();

    if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');
    sendSuccess(res, serializePublicDrive(drive));
  });

  router.get('/events/:slug/volunteer-opportunities', async (req, res) => {
    const parsedSlug = slugSchema.safeParse(req.params.slug);
    if (!parsedSlug.success) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const event = await Event.findOne({
      slug: parsedSlug.data,
      publicationStatus: 'published',
      deletedAt: null,
    }).select('_id slug title').lean();

    if (!event) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const now = new Date();
    const drives = await RecruitmentDrive.find({
      event: event._id,
      recruitmentType: 'EVENT_VOLUNTEER',
      publicationStatus: 'published',
      deletedAt: null,
    })
      .populate('event', 'slug title')
      .sort({ opensAt: -1 })
      .limit(10)
      .lean();

    const active = drives.map(d => serializePublicDrive(d, now)).filter(d => d.isAcceptingApplications);
    sendSuccess(res, { event: { id: String(event._id), slug: event.slug, title: event.title }, opportunities: active });
  });

  router.post('/recruitment/drives/:slug/applications', submissionLimiter, async (req, res) => {
    const parsedSlug = slugSchema.safeParse(req.params.slug);
    if (!parsedSlug.success) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');

    const drive = await RecruitmentDrive.findOne({
      slug: parsedSlug.data,
      publicationStatus: 'published',
      deletedAt: null,
    }).lean();
    if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');

    const availability = deriveDriveAvailability(drive);
    if (!availability.isAcceptingApplications) {
      throw new ApiError(409, 'RECRUITMENT_CLOSED', 'This recruitment drive is not currently accepting applications.');
    }

    const parsed = submitApplicationBody.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid application submission.');
    }
    const data = parsed.data;
    const normalizedEmail = data.email.trim().toLowerCase();

    const existing = await RecruitmentApplication.findOne({
      drive: drive._id,
      'applicant.normalizedEmail': normalizedEmail,
    }).select('_id').lean();
    if (existing) {
      throw new ApiError(409, 'DUPLICATE_APPLICATION', 'An application for this recruitment drive has already been received.');
    }

    const cleanedCustomAnswers = validateCustomAnswers(drive.formFields, data.customAnswers);
    const referenceNumber = generateApplicationReference();

    const application = await RecruitmentApplication.create({
      referenceNumber,
      drive: drive._id,
      recruitmentType: drive.recruitmentType,
      academicSession: drive.academicSession ?? null,
      event: drive.event ?? null,
      applicant: {
        fullName: data.fullName,
        email: normalizedEmail,
        normalizedEmail,
        phone: data.phone ?? null,
        institution: data.institution ?? null,
        rollNumber: data.rollNumber ?? null,
        course: data.course ?? null,
        branch: data.branch ?? null,
        academicYear: data.academicYear ?? null,
        graduationYear: data.graduationYear ?? null,
        githubUrl: data.githubUrl ?? null,
        linkedinUrl: data.linkedinUrl ?? null,
        portfolioUrl: data.portfolioUrl ?? null,
      },
      preferredPositions: data.preferredPositions,
      technicalInterests: data.technicalInterests,
      skills: data.skills,
      experience: data.experience ?? null,
      motivation: data.motivation ?? null,
      availability: data.availability ?? null,
      formVersion: drive.formVersion ?? 1,
      formSnapshot: drive.formFields ?? [],
      customAnswers: cleanedCustomAnswers,
      consentAcknowledged: true,
      privacyCharterVersion: data.privacyCharterVersion ?? 'current',
      status: 'submitted',
      statusHistory: [{
        fromStatus: null,
        toStatus: 'submitted',
        actor: null,
        changedAt: new Date(),
        internalNote: null,
        applicantMessage: 'Application received.',
      }],
    });

    await recordAudit({
      action: AUDIT_ACTIONS.APPLICATION_SUBMIT,
      actor: null,
      targetType: 'recruitmentApplication',
      targetId: application._id,
      requestId: req.requestId,
      summary: { contentType: drive.recruitmentType, slug: referenceNumber },
    }).catch(() => {});

    const settingsDoc = await SiteSettings.findOne({ _id: SITE_SETTINGS_ID, publicationStatus: 'published', deletedAt: null })
      .populate('publishedRevision', 'snapshot')
      .lean();

    sendSuccess(res, {
      referenceNumber,
      driveTitle: drive.title,
      recruitmentType: drive.recruitmentType,
      status: 'submitted',
      submittedAt: application.submittedAt,
      officialEmail: settingsDoc?.publishedRevision?.snapshot?.officialEmail ?? null,
    }, 201);
  });

  return router;
}
