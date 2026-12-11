import mongoose from 'mongoose';
import { bounded, localDate, order, slug, text } from '../validators/fields.js';
import { embedded, publication, reference, references, requirePublishedRevision, schema, verification } from './shared.js';

const participant = embedded({ name: text(150, true), member: reference('TeamMember') });

const achievementSchema = schema({
  title: text(180, true),
  slug: slug(),
  description: text(8000, true),
  category: { type: String, enum: ['competition', 'project', 'recognition', 'community', 'other'], required: true },
  date: localDate(),
  participants: bounded(participant, 40),
  event: reference('Event'),
  project: reference('Project'),
  media: references('Media', 30),
  verificationStatus: verification(),
  displayOrder: order(),
  ...publication,
}, 'achievements');

achievementSchema.pre('validate', function () {
  if (this.publicationStatus === 'published' && this.publishedListing?.verificationStatus !== 'verified') {
    this.invalidate('publishedListing.verificationStatus', 'Verify the achievement before publishing.');
  }
});
requirePublishedRevision(achievementSchema, { requiresListing: true });
achievementSchema.index({ slug: 1 }, { unique: true });
achievementSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.displayOrder': 1, _id: 1 });

export const Achievement = mongoose.model('Achievement', achievementSchema);
