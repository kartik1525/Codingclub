import mongoose from 'mongoose';
import { calendarDateAt, isTimezone, localDate, optionalDate, optionalUrl, order, slug, text } from '../validators/fields.js';
import { checkDateOrder, embedded, mediaReference, publication, requirePublishedRevision, schema, seo, strings } from './shared.js';

const schedule = embedded({
  timezone: { ...text(100, true), default: 'Asia/Kolkata', validate: isTimezone },
  verification: { type: String, enum: ['unconfirmed', 'confirmed'], default: 'unconfirmed', required: true },
  startsOn: localDate(),
  endsOn: localDate(),
  startAt: optionalDate(),
  endAt: optionalDate(),
});

const registration = embedded({
  enabled: { type: Boolean, default: false },
  opensAt: optionalDate(),
  closesAt: optionalDate(),
  externalUrl: optionalUrl(),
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
  if (this.registration?.enabled && !this.registration.externalUrl) this.invalidate('registration.externalUrl', 'Enabled registration requires an external URL.');
  checkDateOrder(this, 'registration.opensAt', 'registration.closesAt');
});

requirePublishedRevision(eventSchema, { requiresListing: true });
eventSchema.index({ slug: 1 }, { unique: true });
eventSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.startsOn': 1, _id: 1 });
eventSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.featured': 1, 'publishedListing.displayOrder': 1, _id: 1 });

export const Event = mongoose.model('Event', eventSchema);
