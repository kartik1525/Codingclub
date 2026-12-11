import mongoose from 'mongoose';
import { optionalDate, text } from '../validators/fields.js';
import { ATTENDEE_CATEGORIES } from './event-attendance-session.js';
import { reference, schema } from './shared.js';

export const CREDENTIAL_STATUSES = ['active', 'revoked', 'expired', 'rotated'];

const eventCheckInCredentialSchema = schema({
  event: { ...reference('Event'), required: true, immutable: true },
  attendeeCategory: { type: String, enum: ATTENDEE_CATEGORIES, required: true, immutable: true },
  attendeeKey: { ...text(140, true), immutable: true },
  attendeeName: text(140, true),
  teamName: text(140),
  registration: reference('EventRegistration'),
  participantMemberId: text(64),
  volunteerProfile: reference('VolunteerProfile'),
  volunteerAssignment: reference('EventVolunteerAssignment'),
  tokenHash: { ...text(128, true), immutable: true, select: false },
  tokenPrefix: { ...text(16, true), immutable: true },
  status: { type: String, enum: CREDENTIAL_STATUSES, default: 'active', required: true },
  expiresAt: optionalDate(),
  revokedAt: optionalDate(),
  revokedBy: reference('Administrator'),
  revokeReason: text(400),
  issuedBy: reference('Administrator'),
  issuedAt: { type: Date, default: Date.now, required: true },
}, 'event_check_in_credentials');

eventCheckInCredentialSchema.index({ tokenHash: 1 }, { unique: true });
eventCheckInCredentialSchema.index({ event: 1, attendeeKey: 1, status: 1 });
eventCheckInCredentialSchema.index({ event: 1, status: 1 });

export const EventCheckInCredential = mongoose.model('EventCheckInCredential', eventCheckInCredentialSchema);
