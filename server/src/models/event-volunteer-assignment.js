import mongoose from 'mongoose';
import { optionalDate, text } from '../validators/fields.js';
import { reference, schema } from './shared.js';

export const ASSIGNMENT_SOURCES = ['permanent_pool', 'event_recruitment', 'manual'];
export const ASSIGNMENT_STATUSES = ['assigned', 'confirmed', 'declined', 'cancelled', 'completed'];

const eventVolunteerAssignmentSchema = schema({
  event: { ...reference('Event'), required: true },
  volunteerProfile: reference('VolunteerProfile'),
  participantEmail: { type: String, trim: true, lowercase: true, maxlength: 180, required: true },
  participantName: text(140, true),
  sourceApplication: reference('RecruitmentApplication'),
  assignmentSource: { type: String, enum: ASSIGNMENT_SOURCES, required: true },
  responsibility: text(140, true),
  coordinator: reference('Administrator'),
  status: { type: String, enum: ASSIGNMENT_STATUSES, default: 'assigned', required: true },
  assignedBy: { ...reference('Administrator'), required: true },
  assignedAt: { type: Date, default: Date.now, required: true },
  completedAt: optionalDate(),
  notes: text(1200),
}, 'event_volunteer_assignments');

eventVolunteerAssignmentSchema.index(
  { event: 1, participantEmail: 1, responsibility: 1 },
  { unique: true, partialFilterExpression: { status: { $ne: 'cancelled' } } },
);
eventVolunteerAssignmentSchema.index({ event: 1, status: 1 });
eventVolunteerAssignmentSchema.index({ volunteerProfile: 1, status: 1 }, { sparse: true });
eventVolunteerAssignmentSchema.index({ sourceApplication: 1 }, { sparse: true });

export const EventVolunteerAssignment = mongoose.model('EventVolunteerAssignment', eventVolunteerAssignmentSchema);
