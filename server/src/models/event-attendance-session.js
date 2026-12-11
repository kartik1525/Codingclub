import mongoose from 'mongoose';
import { bounded, localDate, optionalDate, text } from '../validators/fields.js';
import { checkDateOrder, ownership, reference, schema } from './shared.js';

export const ATTENDANCE_SESSION_STATUSES = ['scheduled', 'open', 'closed', 'cancelled'];
export const ATTENDEE_CATEGORIES = ['participant', 'permanent_volunteer', 'event_volunteer'];

const eventAttendanceSessionSchema = schema({
  event: { ...reference('Event'), required: true, immutable: true },
  title: text(160, true),
  description: text(1000),
  sessionDate: localDate(),
  opensAt: optionalDate(),
  closesAt: optionalDate(),
  requiresCheckOut: { type: Boolean, default: false },
  eligibleCategories: bounded({ type: String, enum: ATTENDEE_CATEGORIES, required: true }, 5),
  status: { type: String, enum: ATTENDANCE_SESSION_STATUSES, default: 'scheduled', required: true },
  ...ownership,
}, 'event_attendance_sessions');

eventAttendanceSessionSchema.pre('validate', function () {
  if (!this.eligibleCategories || this.eligibleCategories.length === 0) {
    this.eligibleCategories = [...ATTENDEE_CATEGORIES];
  }
  checkDateOrder(this, 'opensAt', 'closesAt');
});

eventAttendanceSessionSchema.index({ event: 1, sessionDate: 1, opensAt: 1 });
eventAttendanceSessionSchema.index({ event: 1, status: 1 });

export const EventAttendanceSession = mongoose.model('EventAttendanceSession', eventAttendanceSessionSchema);
