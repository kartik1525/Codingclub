import mongoose from 'mongoose';
import { bounded, calendarDateAt, isTimezone, localDate, optionalDate, optionalInteger, optionalUrl, order, slug, text } from '../validators/fields.js';
import { FORM_FIELD_TYPES } from './recruitment-drive.js';
import { checkDateOrder, embedded, mediaReference, publication, requirePublishedRevision, schema, seo, strings } from './shared.js';

const schedule = embedded({
  timezone: { ...text(100, true), default: 'Asia/Kolkata', validate: isTimezone },
  verification: { type: String, enum: ['unconfirmed', 'confirmed'], default: 'unconfirmed', required: true },
  startsOn: localDate(),
  endsOn: localDate(),
  startAt: optionalDate(),
  endAt: optionalDate(),
});

const regFormField = embedded({
  key: slug(),
  label: text(150, true),
  type: { type: String, enum: FORM_FIELD_TYPES, required: true },
  scope: { type: String, enum: ['individual', 'team', 'both'], default: 'individual' },
  helpText: text(300),
  required: { type: Boolean, default: false },
  options: bounded(text(120, true), 40),
  minLength: { type: Number, min: 0, max: 5000, default: null },
  maxLength: { type: Number, min: 1, max: 5000, default: null },
  minValue: { type: Number, default: null },
  maxValue: { type: Number, default: null },
  displayOrder: order(),
});

const registration = embedded({
  mode: { type: String, enum: ['internal', 'external', 'none'], default: 'none', required: true },
  enabled: { type: Boolean, default: false },
  opensAt: optionalDate(),
  closesAt: optionalDate(),
  externalUrl: optionalUrl(),
  format: { type: String, enum: ['individual', 'team', 'both'], default: 'individual' },
  minTeamSize: { type: Number, min: 1, max: 20, default: 2 },
  maxTeamSize: { type: Number, min: 1, max: 20, default: 4 },
  maxAttendees: optionalInteger(1, 100_000),
  maxTeams: optionalInteger(1, 50_000),
  approvalMode: { type: String, enum: ['automatic', 'manual'], default: 'automatic' },
  waitlistEnabled: { type: Boolean, default: false },
  eligibility: text(1500),
  cancellationPolicy: text(1000),
  instructions: text(2000),
  formVersion: { type: Number, min: 1, default: 1 },
  formFields: bounded(regFormField, 40),
  confirmedAttendeesCount: { type: Number, min: 0, default: 0 },
  confirmedTeamsCount: { type: Number, min: 0, default: 0 },
  notice: text(1000),
});

const eventSchema = schema({
  title: text(180, true),
  slug: slug(),
  legacyIds: strings(100, 12),
  summary: text(500, true),
  description: text(12_000),
  category: { type: String, enum: ['hackathon', 'workshop', 'community', 'contest', 'other'], required: true },
  schedule: { type: schedule, required: true, default: () => ({}) },
  venue: text(250),
  eventWebsiteUrl: optionalUrl(),
  topics: strings(120, 30),
  organizers: { type: embedded({ organization: text(160), contactName: text(120), information: text(1000) }), default: null },
  coverMedia: mediaReference(),
  posterMedia: mediaReference(),
  registration: { type: registration, required: true, default: () => ({}) },
  outcome: { type: String, enum: ['unconfirmed', 'completed', 'cancelled', 'postponed'], default: 'unconfirmed', required: true },
  featured: { type: Boolean, default: false },
  displayOrder: order(),
  seo: { type: seo, default: () => ({}) },
  ...publication,
}, 'events');

eventSchema.pre('validate', function () {
  const schedule = this.schedule;
  if (schedule) {
    if (schedule.verification === 'confirmed' && !schedule.startsOn) this.invalidate('schedule.startsOn', 'A confirmed schedule needs a start date.');
    if (schedule.endsOn && !schedule.startsOn) this.invalidate('schedule.startsOn', 'An end date requires a start date.');
    if (schedule.endAt && !schedule.startAt) this.invalidate('schedule.startAt', 'An exact end time requires an exact start time.');
    checkDateOrder(this, 'schedule.startsOn', 'schedule.endsOn');
    checkDateOrder(this, 'schedule.startAt', 'schedule.endAt');
    if (schedule.timezone && isTimezone(schedule.timezone)) {
      for (const [instant, day] of [['startAt', 'startsOn'], ['endAt', 'endsOn']]) {
        if (schedule[instant] && calendarDateAt(schedule[instant], schedule.timezone) !== schedule[day]) {
          this.invalidate(`schedule.${day}`, 'The calendar date must match the timestamp in the event timezone.');
        }
      }
    }
  }
  if (this.registration) {
    // Backward compatibility: infer 'external' when enabled + externalUrl are set with default 'none'
    if (this.registration.mode === 'none' && this.registration.enabled && this.registration.externalUrl) {
      this.registration.mode = 'external';
    }
    if (this.registration.mode === 'none' && this.registration.enabled) {
      this.invalidate('registration.enabled', 'Registration cannot be enabled when registration mode is none.');
    }
    if (this.registration.mode === 'external' && this.registration.enabled && !this.registration.externalUrl && !this.eventWebsiteUrl) {
      this.invalidate('registration.externalUrl', 'External registration requires an external registration URL or dedicated event website.');
    }
    if (this.registration.mode === 'internal' && ['team', 'both'].includes(this.registration.format)) {
      const minS = Number(this.registration.minTeamSize ?? 2);
      const maxS = Number(this.registration.maxTeamSize ?? 4);
      if (maxS < minS) {
        this.invalidate('registration.maxTeamSize', 'Maximum team size must be greater than or equal to minimum team size.');
      }
    }
    const keys = new Set();
    for (const f of this.registration.formFields ?? []) {
      if (keys.has(f.key)) {
        this.invalidate('registration.formFields', `Duplicate registration form field key: ${f.key}`);
        break;
      }
      keys.add(f.key);
    }
  }
  checkDateOrder(this, 'registration.opensAt', 'registration.closesAt');
});

requirePublishedRevision(eventSchema, { requiresListing: true });
eventSchema.index({ slug: 1 }, { unique: true });
eventSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.startsOn': 1, _id: 1 });
eventSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.featured': 1, 'publishedListing.displayOrder': 1, _id: 1 });

export const Event = mongoose.model('Event', eventSchema);
