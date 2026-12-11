import mongoose from 'mongoose';
import { bounded, isHttpsUrl, localDate, optionalDate, order, slug, text } from '../validators/fields.js';
import { checkDateOrder, embedded, mediaReference, ownership, publication, reference, requirePublishedRevision, schema, strings } from './shared.js';

const individualLink = embedded({
  type: { type: String, enum: ['email', 'github', 'linkedin', 'website', 'other'], required: true },
  destination: text(2048, true),
  verifiedAt: optionalDate(),
  publicConsent: { type: Boolean, default: false },
});
individualLink.pre('validate', function () {
  const valid = this.type === 'email'
    ? /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(this.destination) && this.destination.length <= 254
    : isHttpsUrl(this.destination);
  if (!valid) this.invalidate('destination', 'Use a valid email or an HTTPS link.');
  if (this.publicConsent && !this.verifiedAt) this.invalidate('verifiedAt', 'Verify an individual link before sharing it.');
});

const memberSchema = schema({
  name: text(150, true),
  slug: slug(),
  portrait: mediaReference(),
  initials: text(8),
  biography: text(6000),
  responsibilities: strings(300, 30),
  technicalInterests: strings(100, 25),
  individualLinks: { ...bounded(individualLink, 15), select: false },
  visibility: { type: String, enum: ['public', 'private'], default: 'private', required: true },
  ...publication,
}, 'team_members');

requirePublishedRevision(memberSchema);
memberSchema.index({ slug: 1 }, { unique: true });

const appointmentSchema = schema({
  member: reference('TeamMember', true),
  academicSession: reference('AcademicSession', true),
  roleKey: slug(),
  designation: text(150, true),
  academicProgram: text(100),
  teamGroup: { type: String, enum: ['president', 'executive', 'leads', 'coordinators', 'other'], required: true },
  responsibilities: strings(300, 30),
  displayOrder: order(),
  startsOn: localDate(),
  endsOn: localDate(),
  isActive: { type: Boolean, default: true, required: true },
  featured: { type: Boolean, default: false },
  ...ownership,
}, 'team_appointments');

appointmentSchema.pre('validate', function () {
  checkDateOrder(this, 'startsOn', 'endsOn');
});
appointmentSchema.index({ academicSession: 1, member: 1, roleKey: 1 }, { unique: true });
appointmentSchema.index({ academicSession: 1, isActive: 1, teamGroup: 1, displayOrder: 1, _id: 1 });
appointmentSchema.index({ member: 1, startsOn: -1, _id: 1 });

export const TeamMember = mongoose.model('TeamMember', memberSchema);
export const TeamAppointment = mongoose.model('TeamAppointment', appointmentSchema);
