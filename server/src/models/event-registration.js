import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { bounded, isEmail, optionalDate, text } from '../validators/fields.js';
import { embedded, reference, schema, Schema, strings } from './shared.js';

export const EVENT_REG_TYPES = ['individual', 'team'];
export const EVENT_REG_STATUSES = ['pending', 'confirmed', 'waitlisted', 'rejected', 'cancelled'];

const participantSchema = embedded({
  memberId: { type: String, trim: true, maxlength: 64, required: true, default: () => crypto.randomUUID() },
  fullName: text(140, true),
  email: { type: String, trim: true, lowercase: true, maxlength: 180, required: true, validate: [isEmail, 'Invalid email address'] },
  normalizedEmail: { type: String, trim: true, lowercase: true, maxlength: 180, required: true },
  phone: text(24),
  institution: text(180),
  rollNumber: text(60),
  course: text(100),
  branch: text(100),
  academicYear: text(40),
  isLeader: { type: Boolean, default: false },
  customAnswers: { type: Schema.Types.Mixed, default: {} },
});

const statusHistorySchema = embedded({
  fromStatus: { type: String, enum: EVENT_REG_STATUSES, default: null },
  toStatus: { type: String, enum: EVENT_REG_STATUSES, required: true },
  actor: reference('Administrator'),
  actorType: { type: String, enum: ['system', 'admin', 'participant'], default: 'system' },
  changedAt: { type: Date, default: Date.now, required: true },
  reason: text(1000),
});

const eventRegistrationSchema = schema({
  referenceNumber: { ...text(40, true), immutable: true },
  event: { ...reference('Event'), required: true, immutable: true },
  registrationType: { type: String, enum: EVENT_REG_TYPES, required: true, immutable: true },
  teamName: text(140),
  participants: {
    type: [participantSchema],
    required: true,
    validate: {
      validator: arr => Array.isArray(arr) && arr.length >= 1 && arr.length <= 20,
      message: 'At least one participant is required.',
    },
  },
  participantCount: { type: Number, min: 1, max: 20, required: true },
  normalizedEmails: strings(180, 20),
  teamCustomAnswers: { type: Schema.Types.Mixed, default: {} },
  formVersion: { type: Number, min: 1, default: 1, required: true, immutable: true },
  formSnapshot: { type: [Schema.Types.Mixed], default: [], immutable: true },
  consentAcknowledged: {
    type: Boolean,
    required: true,
    validate: { validator: v => v === true, message: 'Privacy consent acknowledgment is required.' },
  },
  status: { type: String, enum: EVENT_REG_STATUSES, default: 'pending', required: true },
  waitlistPosition: { type: Number, min: 1, default: null },
  statusHistory: { type: [statusHistorySchema], default: [] },
  decision: {
    type: embedded({
      decidedBy: reference('Administrator'),
      decidedAt: optionalDate(),
      outcome: { type: String, enum: ['confirmed', 'rejected', 'cancelled'] },
      reason: text(1000),
    }),
    default: undefined,
  },
  submittedAt: { type: Date, default: Date.now, required: true, immutable: true },
}, 'event_registrations');

eventRegistrationSchema.index({ referenceNumber: 1 }, { unique: true });
eventRegistrationSchema.index(
  { event: 1, normalizedEmails: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['pending', 'confirmed', 'waitlisted'] } } },
);
eventRegistrationSchema.index({ event: 1, status: 1, waitlistPosition: 1, submittedAt: 1 });
eventRegistrationSchema.index({ event: 1, registrationType: 1, status: 1 });

export const EventRegistration = mongoose.model('EventRegistration', eventRegistrationSchema);
