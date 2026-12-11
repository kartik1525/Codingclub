import mongoose from 'mongoose';
import { bounded, isDestination, localDate, optionalDate, optionalUrl, order, text } from '../validators/fields.js';

export const { Schema } = mongoose;
const { ObjectId } = Schema.Types;
export const PUB_STATES = ['draft', 'published', 'archived'];
export const VERIFY_STATES = ['pending', 'verified', 'disputed'];
export const CONTENT_TYPES = ['event', 'gallery', 'project', 'teamMember', 'technicalArea', 'pageContent', 'announcement', 'achievement', 'siteSettings'];

export function embedded(definition) {
  return new Schema(definition, { _id: false, strict: 'throw' });
}

export function schema(definition, collection, options = {}) {
  return new Schema(definition, { collection, timestamps: true, strict: 'throw', optimisticConcurrency: true, ...options });
}

export const reference = (ref, required = false) => ({ type: ObjectId, ref, required, ...(required ? {} : { default: null }) });
export const references = (ref, max) => bounded({ type: ObjectId, ref, required: true }, max);
export const strings = (length, max) => bounded(text(length, true), max);
export const mediaReference = () => reference('Media');
export const verification = () => ({ type: String, enum: VERIFY_STATES, default: 'pending', required: true });

export const cta = embedded({ label: text(80, true), destination: { ...optionalUrl(isDestination), required: true } });
export const seo = embedded({
  title: text(80),
  description: text(200),
  socialImage: mediaReference(),
  noIndex: { type: Boolean, default: false },
});

export const softDelete = {
  deletedAt: optionalDate(),
  deletedBy: { ...reference('Administrator'), select: false },
};

export const ownership = {
  createdBy: { ...reference('Administrator'), immutable: true, select: false },
  updatedBy: { ...reference('Administrator'), select: false },
};

const publicListing = embedded({
  featured: { type: Boolean, default: false },
  displayOrder: order(),
  category: text(80),
  startsOn: localDate(),
  startsAt: optionalDate(),
  expiresAt: optionalDate(),
  event: reference('Event'),
  verificationStatus: { type: String, enum: VERIFY_STATES, default: null },
});

export const publication = {
  publicationStatus: { type: String, enum: PUB_STATES, default: 'draft', required: true },
  publishedRevision: reference('ContentRevision'),
  publishedAt: optionalDate(),
  publishedBy: { ...reference('Administrator'), select: false },
  archivedAt: optionalDate(),
  archivedBy: { ...reference('Administrator'), select: false },
  publishedListing: { type: publicListing, default: null },
  ...ownership,
  ...softDelete,
};

export function requirePublishedRevision(modelSchema, { requiresListing = false } = {}) {
  modelSchema.pre('validate', function () {
    if (this.publicationStatus !== 'published') return;
    if (!this.publishedRevision) this.invalidate('publishedRevision', 'Published content requires a saved revision.');
    if (!this.publishedAt) this.invalidate('publishedAt', 'Published content requires a publication date.');
    if (requiresListing && !this.publishedListing) this.invalidate('publishedListing', 'Published content requires listing fields from its revision.');
  });
}

export function checkDateOrder(document, start, end) {
  const first = document.get(start);
  const last = document.get(end);
  if (first != null && last != null && last < first) document.invalidate(end, 'End must be on or after start.');
}
