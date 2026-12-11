import mongoose from 'mongoose';
import { bounded, order, slug, text } from '../validators/fields.js';
import { embedded, mediaReference, publication, reference, requirePublishedRevision, schema, verification } from './shared.js';

const item = embedded({
  media: reference('Media', true),
  caption: text(500),
  altOverride: { ...text(300), default: null },
});

const gallerySchema = schema({
  title: text(180, true),
  slug: slug(),
  description: text(3000),
  event: reference('Event'),
  coverMedia: mediaReference(),
  items: bounded(item, 100),
  featured: { type: Boolean, default: false },
  attributionStatus: verification(),
  displayOrder: order(),
  ...publication,
}, 'galleries');

gallerySchema.pre('validate', function () {
  const ids = (this.items ?? []).filter(item => item?.media).map(item => String(item.media));
  if (new Set(ids).size !== ids.length) this.invalidate('items', 'A media item can appear only once in a gallery.');
  if (this.publicationStatus === 'published' && this.publishedListing?.verificationStatus !== 'verified') {
    this.invalidate('publishedListing.verificationStatus', 'Verify gallery attribution before publishing.');
  }
});
requirePublishedRevision(gallerySchema, { requiresListing: true });
gallerySchema.index({ slug: 1 }, { unique: true });
gallerySchema.index({ 'publishedListing.event': 1, publicationStatus: 1, deletedAt: 1, 'publishedListing.displayOrder': 1, _id: 1 });
gallerySchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.featured': 1, 'publishedListing.displayOrder': 1, _id: 1 });

export const Gallery = mongoose.model('Gallery', gallerySchema);
