import mongoose from 'mongoose';
import { bounded, isEmail, isHttpsUrl, optionalDate, optionalUrl, text } from '../validators/fields.js';
import { RECRUITMENT_TYPES } from './recruitment-drive.js';
import { embedded, reference, schema, Schema, strings } from './shared.js';

export const APPLICATION_STATUSES = [
  'submitted',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'waitlisted',
  'approved',
  'rejected',
  'withdrawn',
];

export const INTERVIEW_MODES = ['online', 'in_person', 'phone'];
export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled', 'no_show'];

const applicantSchema = embedded({
  fullName: text(140, true),
  email: { type: String, trim: true, lowercase: true, maxlength: 180, required: true, validate: [isEmail, 'Invalid email address'] },
  normalizedEmail: { type: String, trim: true, lowercase: true, maxlength: 180, required: true },
  phone: text(24),
  institution: text(180),
  rollNumber: text(60),
  course: text(100),
  branch: text(100),
  academicYear: text(40),
  graduationYear: { type: Number, min: 2020, max: 2040, default: null },
  githubUrl: optionalUrl(isHttpsUrl),
  linkedinUrl: optionalUrl(isHttpsUrl),
  portfolioUrl: optionalUrl(isHttpsUrl),
});

const statusHistorySchema = embedded({
  fromStatus: { type: String, enum: APPLICATION_STATUSES, default: null },
  toStatus: { type: String, enum: APPLICATION_STATUSES, required: true },
  actor: reference('Administrator'),
  changedAt: { type: Date, default: Date.now, required: true },
  internalNote: text(1500),
  applicantMessage: text(1000),
});

const interviewSchema = embedded({
  scheduledDate: text(20),
  scheduledTime: text(20),
  mode: { type: String, enum: INTERVIEW_MODES, default: null },
  locationOrLink: text(400),
  interviewers: bounded({ type: Schema.Types.ObjectId, ref: 'Administrator' }, 10),
  status: { type: String, enum: INTERVIEW_STATUSES, default: null },
  notes: text(2000),
});

const recruitmentApplicationSchema = schema({
  referenceNumber: { ...text(40, true), immutable: true },
  drive: { ...reference('RecruitmentDrive'), required: true, immutable: true },
  recruitmentType: { type: String, enum: RECRUITMENT_TYPES, required: true, immutable: true },
  academicSession: reference('AcademicSession'),
  event: reference('Event'),
  applicant: { type: applicantSchema, required: true },
  preferredPositions: strings(120, 10),
  technicalInterests: strings(80, 20),
  skills: strings(80, 30),
  experience: text(3000),
  motivation: text(3000),
  availability: text(500),
  formVersion: { type: Number, min: 1, default: 1, required: true, immutable: true },
  formSnapshot: { type: [Schema.Types.Mixed], default: [], immutable: true },
  customAnswers: { type: Schema.Types.Mixed, default: {} },
  consentAcknowledged: {
    type: Boolean,
    required: true,
    validate: { validator: v => v === true, message: 'Privacy consent acknowledgment is required.' },
  },
  privacyCharterVersion: text(40),
  status: { type: String, enum: APPLICATION_STATUSES, default: 'submitted', required: true },
  statusHistory: { type: [statusHistorySchema], default: [] },
  interview: { type: interviewSchema, default: undefined },
  aggregateScore: {
    type: embedded({
      averageScore: { type: Number, min: 0, default: 0 },
      maxPossibleScore: { type: Number, min: 0, default: 0 },
      evaluationCount: { type: Number, min: 0, default: 0 },
    }),
    default: () => ({ averageScore: 0, maxPossibleScore: 0, evaluationCount: 0 }),
  },
  decision: {
    type: embedded({
      decidedBy: reference('Administrator'),
      decidedAt: optionalDate(),
      outcome: { type: String, enum: ['approved', 'rejected'] },
      summary: text(1500),
    }),
    default: undefined,
  },
  resultingVolunteerProfileId: reference('VolunteerProfile'),
  resultingEventAssignmentId: reference('EventVolunteerAssignment'),
  resultingTeamMemberId: reference('TeamMember'),
  submittedAt: { type: Date, default: Date.now, required: true, immutable: true },
}, 'recruitment_applications');

recruitmentApplicationSchema.index({ referenceNumber: 1 }, { unique: true });
recruitmentApplicationSchema.index({ drive: 1, 'applicant.normalizedEmail': 1 }, { unique: true });
recruitmentApplicationSchema.index({ drive: 1, status: 1, submittedAt: -1 });
recruitmentApplicationSchema.index({ recruitmentType: 1, status: 1, submittedAt: -1 });
recruitmentApplicationSchema.index({ event: 1, status: 1 }, { sparse: true });

export const RecruitmentApplication = mongoose.model('RecruitmentApplication', recruitmentApplicationSchema);
