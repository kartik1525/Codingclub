import mongoose from 'mongoose';
import { isEmail, optionalDate, text } from '../validators/fields.js';
import { ownership, reference, references, schema, strings } from './shared.js';

export const VOLUNTEER_STATUSES = ['active', 'inactive', 'suspended', 'alumni', 'resigned'];

const volunteerProfileSchema = schema({
  volunteerCode: { ...text(40, true), immutable: true },
  sourceApplication: reference('RecruitmentApplication'),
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
  skills: strings(80, 30),
  preferredResponsibilities: strings(120, 15),
  technicalInterests: strings(80, 20),
  availability: text(500),
  academicSessions: references('AcademicSession', 12),
  joinedAt: { type: Date, default: Date.now, required: true },
  status: { type: String, enum: VOLUNTEER_STATUSES, default: 'active', required: true },
  internalNotes: text(2000),
  archivedAt: optionalDate(),
  ...ownership,
}, 'volunteer_profiles');

volunteerProfileSchema.index({ volunteerCode: 1 }, { unique: true });
volunteerProfileSchema.index({ normalizedEmail: 1 }, { unique: true });
volunteerProfileSchema.index({ sourceApplication: 1 }, { unique: true, sparse: true });
volunteerProfileSchema.index({ status: 1, joinedAt: -1 });

export const VolunteerProfile = mongoose.model('VolunteerProfile', volunteerProfileSchema);
