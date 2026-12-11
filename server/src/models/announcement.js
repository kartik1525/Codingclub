import mongoose from 'mongoose';
import { optionalDate, slug, text } from '../validators/fields.js';
import { checkDateOrder, cta, publication, requirePublishedRevision, schema } from './shared.js';

const announcementSchema = schema({
  title: text(180, true),
  slug: slug(),
  description: text(6000, true),
  category: { type: String, enum: ['club', 'event', 'membership', 'opportunity', 'other'], required: true },
  priority: { type: String, enum: ['normal', 'high', 'urgent'], default: 'normal', required: true },
  cta: { type: cta, default: null },
  startsAt: optionalDate(),
  expiresAt: optionalDate(),
  featured: { type: Boolean, default: false },
  ...publication,
}, 'announcements');

announcementSchema.pre('validate', function () {
  checkDateOrder(this, 'startsAt', 'expiresAt');
  if (this.startsAt && this.expiresAt && this.startsAt.getTime() === this.expiresAt.getTime()) {
    this.invalidate('expiresAt', 'Expiration must be after visibility starts.');
  }
});
requirePublishedRevision(announcementSchema, { requiresListing: true });
announcementSchema.index({ slug: 1 }, { unique: true });
announcementSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.startsAt': 1, 'publishedListing.expiresAt': 1, _id: 1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
