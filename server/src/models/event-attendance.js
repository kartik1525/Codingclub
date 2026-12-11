import mongoose from 'mongoose';
import { bounded, optionalDate, text } from '../validators/fields.js';
import { ATTENDEE_CATEGORIES } from './event-attendance-session.js';
import { embedded, reference, schema } from './shared.js';

export const ATTENDANCE_STATUSES = ['present', 'absent', 'excused', 'invalidated'];
export const CHECK_IN_METHODS = ['qr', 'manual'];

const correctionEntrySchema = embedded({
  previousStatus: { type: String, enum: ATTENDANCE_STATUSES, required: true },
  newStatus: { type: String, enum: ATTENDANCE_STATUSES, required: true },
  previousCheckedOutAt: optionalDate(),
  newCheckedOutAt: optionalDate(),
  reason: text(800, true),
  correctedBy: { ...reference('Administrator'), required: true },
  correctedAt: { type: Date, default: Date.now, required: true },
});

const eventAttendanceSchema = schema({
  event: { ...reference('Event'), required: true, immutable: true },
  session: { ...reference('EventAttendanceSession'), required: true, immutable: true },
  attendeeCategory: { type: String, enum: ATTENDEE_CATEGORIES, required: true, immutable: true },
  attendeeKey: { ...text(140, true), immutable: true },
  attendeeName: text(140, true),
  teamName: text(140),
  registration: reference('EventRegistration'),
  participantMemberId: text(64),
  volunteerProfile: reference('VolunteerProfile'),
  volunteerAssignment: reference('EventVolunteerAssignment'),
  credential: reference('EventCheckInCredential'),
  checkedInAt: { type: Date, default: Date.now, required: true },
  checkedOutAt: optionalDate(),
  durationMinutes: { type: Number, min: 0, default: null },
  status: { type: String, enum: ATTENDANCE_STATUSES, default: 'present', required: true },
  checkInMethod: { type: String, enum: CHECK_IN_METHODS, required: true },
  checkOutMethod: { type: String, enum: CHECK_IN_METHODS, default: null },
  checkedInBy: reference('Administrator'),
  checkedOutBy: reference('Administrator'),
  notes: text(1000),
  correctionHistory: bounded(correctionEntrySchema, 50),
}, 'event_attendances');

eventAttendanceSchema.index({ session: 1, attendeeCategory: 1, attendeeKey: 1 }, { unique: true });
eventAttendanceSchema.index({ event: 1, session: 1, status: 1 });
eventAttendanceSchema.index({ event: 1, attendeeCategory: 1, status: 1 });

export const EventAttendance = mongoose.model('EventAttendance', eventAttendanceSchema);
