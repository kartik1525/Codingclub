import mongoose from 'mongoose';
import { bounded, text } from '../validators/fields.js';
import { reference, schema } from './shared.js';

export const ORGANIZER_CAPABILITIES = [
  'view', 'review', 'decide', 'manage', 'export',
  'check-in', 'check-out', 'correct', 'manage-credentials',
];

const eventOrganizerSchema = schema({
  event: { ...reference('Event'), required: true },
  administrator: { ...reference('Administrator'), required: true },
  roleLabel: text(80),
  capabilities: bounded({ type: String, enum: ORGANIZER_CAPABILITIES, required: true }, 8),
  isActive: { type: Boolean, default: true, required: true },
  assignedBy: { ...reference('Administrator'), required: true },
}, 'event_organizer_assignments');

eventOrganizerSchema.index({ event: 1, administrator: 1 }, { unique: true });
eventOrganizerSchema.index({ administrator: 1, isActive: 1 });

export const EventOrganizerAssignment = mongoose.model('EventOrganizerAssignment', eventOrganizerSchema);
