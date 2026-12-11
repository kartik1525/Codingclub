import crypto from 'node:crypto';
import { hasPermission } from '../constants/permissions.js';
import { ApplicationReview } from '../models/application-review.js';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { EventVolunteerAssignment } from '../models/event-volunteer-assignment.js';
import { RecruitmentApplication } from '../models/recruitment-application.js';
import { RecruitmentDrive } from '../models/recruitment-drive.js';
import { RecruitmentReviewerAssignment } from '../models/recruitment-reviewer.js';
import { TeamMember } from '../models/team.js';
import { VolunteerProfile } from '../models/volunteer-profile.js';
import { ApiError } from '../utils/api-response.js';
import { adminTransaction } from './admin-transaction.js';
import { recordAudit } from './audit.js';

export const ALLOWED_APPLICATION_TRANSITIONS = {
  submitted: ['under_review', 'shortlisted', 'interview_scheduled', 'waitlisted', 'approved', 'rejected', 'withdrawn'],
  under_review: ['shortlisted', 'interview_scheduled', 'waitlisted', 'approved', 'rejected', 'withdrawn'],
  shortlisted: ['interview_scheduled', 'waitlisted', 'approved', 'rejected', 'withdrawn'],
  interview_scheduled: ['shortlisted', 'waitlisted', 'approved', 'rejected', 'withdrawn'],
  waitlisted: ['shortlisted', 'interview_scheduled', 'approved', 'rejected', 'withdrawn'],
  approved: [],
  rejected: [],
  withdrawn: [],
};

export function assertTransitionAllowed(fromStatus, toStatus) {
  const allowed = ALLOWED_APPLICATION_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new ApiError(409, 'INVALID_STATUS_TRANSITION', `Cannot transition application from "${fromStatus}" to "${toStatus}".`);
  }
}

export function deriveDriveAvailability(drive, now = new Date()) {
  if (!drive || drive.deletedAt) {
    return { effectiveStatus: 'archived', isAcceptingApplications: false };
  }
  if (drive.publicationStatus === 'archived' || drive.recruitmentStatus === 'archived') {
    return { effectiveStatus: 'archived', isAcceptingApplications: false };
  }
  if (drive.publicationStatus !== 'published') {
    return { effectiveStatus: 'draft', isAcceptingApplications: false };
  }
  if (drive.recruitmentStatus === 'closed' || drive.closedAt) {
    return { effectiveStatus: 'closed', isAcceptingApplications: false };
  }
  const opensAt = drive.opensAt ? new Date(drive.opensAt) : null;
  const closesAt = drive.closesAt ? new Date(drive.closesAt) : null;
  if (opensAt && now < opensAt) {
    return { effectiveStatus: 'scheduled', isAcceptingApplications: false };
  }
  if (closesAt && now > closesAt) {
    return { effectiveStatus: 'closed', isAcceptingApplications: false };
  }
  return { effectiveStatus: 'open', isAcceptingApplications: true };
}

export function generateApplicationReference() {
  return `BBS-REC-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function generateVolunteerCode() {
  return `BBS-VOL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function validateCustomAnswers(formFields = [], rawAnswers = {}) {
  const answers = rawAnswers && typeof rawAnswers === 'object' && !Array.isArray(rawAnswers) ? rawAnswers : {};
  const cleaned = {};

  for (const field of formFields) {
    const val = answers[field.key];
    const isEmpty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);

    if (field.required && isEmpty) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Field "${field.label}" is required.`);
    }
    if (isEmpty) continue;

    if (field.type === 'short_text' || field.type === 'long_text') {
      const str = String(val).trim();
      if (field.minLength != null && str.length < field.minLength) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be at least ${field.minLength} characters.`);
      }
      if (field.maxLength != null && str.length > field.maxLength) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be at most ${field.maxLength} characters.`);
      }
      cleaned[field.key] = str;
    } else if (field.type === 'number') {
      const num = Number(val);
      if (!Number.isFinite(num)) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be a valid number.`);
      }
      if (field.minValue != null && num < field.minValue) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be >= ${field.minValue}.`);
      }
      if (field.maxValue != null && num > field.maxValue) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be <= ${field.maxValue}.`);
      }
      cleaned[field.key] = num;
    } else if (field.type === 'single_select' || field.type === 'dropdown') {
      const str = String(val).trim();
      if (field.options?.length && !field.options.includes(str)) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" has an unsupported selection.`);
      }
      cleaned[field.key] = str;
    } else if (field.type === 'multi_select') {
      const arr = Array.isArray(val) ? val.map(v => String(v).trim()).filter(Boolean) : [String(val).trim()];
      if (field.options?.length && arr.some(v => !field.options.includes(v))) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" contains an unsupported option.`);
      }
      cleaned[field.key] = [...new Set(arr)];
    } else if (field.type === 'checkbox') {
      const boolVal = Boolean(val);
      if (field.required && !boolVal) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be checked.`);
      }
      cleaned[field.key] = boolVal;
    } else if (field.type === 'url') {
      const str = String(val).trim();
      let parsed;
      try {
        parsed = new URL(str);
      } catch {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must be a valid URL.`);
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new ApiError(400, 'VALIDATION_ERROR', `"${field.label}" must use http or https.`);
      }
      cleaned[field.key] = str;
    }
  }

  return cleaned;
}

export function computeEvaluationScores(criteria = [], submittedScores = []) {
  const criteriaMap = new Map(criteria.map(c => [c.key, c]));
  const normalizedScores = [];
  let totalWeightedScore = 0;
  let maxPossibleScore = 0;

  for (const item of submittedScores) {
    const crit = criteriaMap.get(item.criterionKey);
    if (!crit) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Unknown evaluation criterion "${item.criterionKey}".`);
    }
    const score = Number(item.score);
    if (!Number.isFinite(score) || score < 0 || score > crit.maxScore) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Score for "${crit.name}" must be between 0 and ${crit.maxScore}.`);
    }
    const weight = Number(crit.weight ?? 1);
    totalWeightedScore += score * weight;
    maxPossibleScore += crit.maxScore * weight;
    normalizedScores.push({
      criterionKey: crit.key,
      criterionName: crit.name,
      score,
      maxScore: crit.maxScore,
      weight,
      comment: item.comment?.trim() || null,
    });
  }

  if (maxPossibleScore === 0 && criteria.length > 0) {
    maxPossibleScore = criteria.reduce((sum, c) => sum + c.maxScore * Number(c.weight ?? 1), 0);
  }

  return {
    scores: normalizedScores,
    totalWeightedScore: Number(totalWeightedScore.toFixed(2)),
    maxPossibleScore: Number(maxPossibleScore.toFixed(2)),
  };
}

export async function resolveDriveReviewerAccess({ auth, driveId, capability, globalPermission }) {
  if (hasPermission(auth.account.role, globalPermission)) {
    return { scope: 'global', assignment: null };
  }
  const assignment = await RecruitmentReviewerAssignment.findOne({
    drive: driveId,
    administrator: auth.account._id,
    isActive: true,
  }).lean();

  if (!assignment || (!assignment.capabilities.includes(capability) && !assignment.capabilities.includes('manage'))) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have reviewer permission for this recruitment drive.');
  }
  return { scope: 'drive', assignment };
}

export async function getAccessibleDriveIds(auth, capability, globalPermission) {
  if (hasPermission(auth.account.role, globalPermission)) return null;
  const rows = await RecruitmentReviewerAssignment.find({
    administrator: auth.account._id,
    isActive: true,
    capabilities: { $in: [capability, 'manage'] },
  }).select('drive').lean();
  return rows.map(r => r.drive);
}

export async function recalculateApplicationAggregateScore(applicationId, session = null) {
  const reviews = await ApplicationReview.find({ application: applicationId }).session(session).lean();
  if (reviews.length === 0) {
    return { averageScore: 0, maxPossibleScore: 0, evaluationCount: 0 };
  }
  const sum = reviews.reduce((acc, r) => acc + Number(r.totalWeightedScore ?? 0), 0);
  const maxSum = reviews.reduce((acc, r) => acc + Number(r.maxPossibleScore ?? 0), 0);
  const aggregate = {
    averageScore: Number((sum / reviews.length).toFixed(2)),
    maxPossibleScore: Number((maxSum / reviews.length).toFixed(2)),
    evaluationCount: reviews.length,
  };
  await RecruitmentApplication.updateOne(
    { _id: applicationId },
    { $set: { aggregateScore: aggregate } },
    { session },
  );
  return aggregate;
}

export async function approveRecruitmentApplication({ applicationId, auth, requestId, summary, internalNote, applicantMessage, responsibility }) {
  return adminTransaction(async (session) => {
    const application = await RecruitmentApplication.findById(applicationId).session(session);
    if (!application) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    if (application.status === 'approved') {
      throw new ApiError(409, 'ALREADY_APPROVED', 'This application has already been approved.');
    }
    assertTransitionAllowed(application.status, 'approved');

    const drive = await RecruitmentDrive.findById(application.drive).session(session);
    if (!drive) throw new ApiError(404, 'NOT_FOUND', 'Recruitment drive not found.');

    if (drive.intakeCapacity != null) {
      const approvedCount = await RecruitmentApplication.countDocuments({
        drive: drive._id,
        status: 'approved',
      }).session(session);
      if (approvedCount >= drive.intakeCapacity) {
        throw new ApiError(409, 'CAPACITY_REACHED', `Recruitment intake capacity (${drive.intakeCapacity}) has been reached.`);
      }
    }

    const prevStatus = application.status;
    let resultingVolunteerProfileId = application.resultingVolunteerProfileId ?? null;
    let resultingEventAssignmentId = application.resultingEventAssignmentId ?? null;
    let resultingTeamMemberId = application.resultingTeamMemberId ?? null;

    if (drive.recruitmentType === 'PERMANENT_VOLUNTEER') {
      let volunteer = await VolunteerProfile.findOne({ normalizedEmail: application.applicant.normalizedEmail }).session(session);
      if (!volunteer) {
        volunteer = new VolunteerProfile({
          volunteerCode: generateVolunteerCode(),
          sourceApplication: application._id,
          fullName: application.applicant.fullName,
          email: application.applicant.email,
          normalizedEmail: application.applicant.normalizedEmail,
          phone: application.applicant.phone ?? null,
          institution: application.applicant.institution ?? null,
          rollNumber: application.applicant.rollNumber ?? null,
          course: application.applicant.course ?? null,
          branch: application.applicant.branch ?? null,
          academicYear: application.applicant.academicYear ?? null,
          graduationYear: application.applicant.graduationYear ?? null,
          skills: application.skills ?? [],
          preferredResponsibilities: application.preferredPositions ?? [],
          technicalInterests: application.technicalInterests ?? [],
          availability: application.availability ?? null,
          academicSessions: drive.academicSession ? [drive.academicSession] : [],
          status: 'active',
          createdBy: auth.account._id,
          updatedBy: auth.account._id,
        });
        await volunteer.save({ session });
        await recordAudit({
          action: AUDIT_ACTIONS.VOLUNTEER_CREATE,
          actor: auth.account._id,
          targetType: 'volunteerProfile',
          targetId: volunteer._id,
          requestId,
          summary: { contentType: 'volunteerProfile', slug: volunteer.volunteerCode },
        }, session);
      } else if (drive.academicSession && !volunteer.academicSessions.some(s => String(s) === String(drive.academicSession))) {
        volunteer.academicSessions.push(drive.academicSession);
        volunteer.updatedBy = auth.account._id;
        await volunteer.save({ session });
      }
      resultingVolunteerProfileId = volunteer._id;
    } else if (drive.recruitmentType === 'EVENT_VOLUNTEER') {
      if (!drive.event) {
        throw new ApiError(422, 'MISSING_EVENT', 'Event-specific volunteer drive has no associated event.');
      }
      const existingVolunteer = await VolunteerProfile.findOne({ normalizedEmail: application.applicant.normalizedEmail }).session(session);
      const assignedResponsibility = responsibility?.trim() || application.preferredPositions?.[0] || 'Event Volunteer';
      const assignment = new EventVolunteerAssignment({
        event: drive.event,
        volunteerProfile: existingVolunteer?._id ?? null,
        participantEmail: application.applicant.normalizedEmail,
        participantName: application.applicant.fullName,
        sourceApplication: application._id,
        assignmentSource: 'event_recruitment',
        responsibility: assignedResponsibility,
        status: 'assigned',
        assignedBy: auth.account._id,
      });
      await assignment.save({ session });
      resultingEventAssignmentId = assignment._id;
      await recordAudit({
        action: AUDIT_ACTIONS.EVENT_VOLUNTEER_ASSIGN,
        actor: auth.account._id,
        targetType: 'eventVolunteerAssignment',
        targetId: assignment._id,
        requestId,
        summary: { contentType: 'eventVolunteerAssignment' },
      }, session);
    } else if (drive.recruitmentType === 'CORE_TEAM') {
      const baseSlug = application.applicant.fullName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80) || 'member';
      const candidateSlug = `${baseSlug}-${String(application._id).slice(-6)}`;
      const existingMember = await TeamMember.findOne({ slug: candidateSlug, deletedAt: null }).session(session);
      if (!existingMember) {
        const initials = application.applicant.fullName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map(p => p[0].toUpperCase())
          .join('');
        const member = new TeamMember({
          slug: candidateSlug,
          name: application.applicant.fullName,
          initials: initials || 'CC',
          technicalInterests: application.technicalInterests ?? [],
          responsibilities: application.preferredPositions ?? [],
          visibility: 'private',
          publicationStatus: 'draft',
          createdBy: auth.account._id,
          updatedBy: auth.account._id,
        });
        await member.save({ session });
        resultingTeamMemberId = member._id;
      } else {
        resultingTeamMemberId = existingMember._id;
      }
    }

    application.status = 'approved';
    application.decision = {
      decidedBy: auth.account._id,
      decidedAt: new Date(),
      outcome: 'approved',
      summary: summary?.trim() || null,
    };
    application.resultingVolunteerProfileId = resultingVolunteerProfileId;
    application.resultingEventAssignmentId = resultingEventAssignmentId;
    application.resultingTeamMemberId = resultingTeamMemberId;
    application.statusHistory.push({
      fromStatus: prevStatus,
      toStatus: 'approved',
      actor: auth.account._id,
      changedAt: new Date(),
      internalNote: internalNote?.trim() || null,
      applicantMessage: applicantMessage?.trim() || null,
    });
    await application.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.APPLICATION_APPROVE,
      actor: auth.account._id,
      targetType: 'recruitmentApplication',
      targetId: application._id,
      requestId,
      summary: { contentType: drive.recruitmentType, slug: application.referenceNumber },
    }, session);

    return application.toObject();
  });
}

export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = Array.isArray(value) ? value.join('; ') : String(value);
  str = str.replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsv(headers, rows) {
  const headLine = headers.map(h => sanitizeCsvCell(h.label)).join(',');
  const bodyLines = rows.map(row => headers.map(h => sanitizeCsvCell(row[h.key])).join(','));
  return [headLine, ...bodyLines].join('\r\n');
}
