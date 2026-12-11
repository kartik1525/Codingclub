import mongoose from 'mongoose';
import { isHttpsUrl, isSitePath, optionalDate, optionalInteger, optionalUrl, text } from '../validators/fields.js';
import { embedded, ownership, reference, schema, softDelete } from './shared.js';

export const MEDIA_VERIFY_STATES = ['pending', 'verified', 'rejected', 'disputed'];
export const MEDIA_LIFECYCLE_STATES = ['uploading', 'active', 'archived', 'pending-deletion', 'deleted'];

const mediaSchema = schema({
  originalFilename: { ...text(255, true), match: /^[^/\\\u0000-\u001f\u007f]+$/u },
  displayName: text(255),
  storageProvider: { type: String, enum: ['static', 'cloudinary', 'object-storage', 'external'], required: true },
  storageKey: text(1024, true),
  cloudinaryAssetId: text(128),
  cloudinaryPublicId: text(512),
  cloudinaryVersion: optionalInteger(1),
  accessMode: { type: String, enum: ['public', 'authenticated'], default: 'public', required: true },
  resourceType: { type: String, enum: ['image'], default: 'image', required: true },
  format: text(20),
  url: optionalUrl(value => isHttpsUrl(value) || isSitePath(value)),
  mimeType: { ...text(100, true), lowercase: true, match: /^[\w.+-]+\/[\w.+-]+$/ },
  sizeBytes: optionalInteger(0),
  originalSizeBytes: optionalInteger(0),
  storedSizeBytes: optionalInteger(0),
  width: optionalInteger(0),
  height: optionalInteger(0),
  checksum: text(64),
  alt: text(300),
  caption: text(500),
  category: { type: String, enum: ['event', 'gallery', 'team', 'project', 'campus', 'branding', 'other'], default: 'other', required: true },
  attribution: {
    type: embedded({ credit: text(200), sourceUrl: optionalUrl(), license: text(200), notes: text(2000) }),
    default: () => ({}),
  },
  associatedEvent: reference('Event'),
  verificationStatus: { type: String, enum: MEDIA_VERIFY_STATES, default: 'pending', required: true },
  verificationNotes: text(1000),
  verifiedAt: optionalDate(),
  verifiedBy: { ...reference('Administrator'), select: false },
  storageLifecycle: { type: String, enum: MEDIA_LIFECYCLE_STATES, default: 'active', required: true },
  archivedAt: optionalDate(),
  archivedBy: { ...reference('Administrator'), select: false },
  replacedBy: reference('Media'),
  replaces: reference('Media'),
  ...ownership,
  ...softDelete,
}, 'media');

mediaSchema.pre('validate', function () {
  if (this.storageProvider === 'external' && !isHttpsUrl(this.url)) this.invalidate('url', 'External media requires an HTTPS URL.');
  if (this.url && this.storageProvider !== 'static' && !isHttpsUrl(this.url)) this.invalidate('url', 'Hosted media requires an HTTPS URL.');
});
mediaSchema.index({ storageProvider: 1, storageKey: 1 }, { unique: true });
mediaSchema.index({ category: 1, verificationStatus: 1, deletedAt: 1, createdAt: -1, _id: 1 });
mediaSchema.index({ storageLifecycle: 1, deletedAt: 1, createdAt: -1, _id: 1 });
mediaSchema.index({ checksum: 1, deletedAt: 1 }, { sparse: true });
mediaSchema.index({ createdBy: 1, deletedAt: 1, createdAt: -1 });

export const Media = mongoose.model('Media', mediaSchema);
