import mongoose from 'mongoose';
import { isHttpsUrl, isSitePath, optionalInteger, optionalUrl, text } from '../validators/fields.js';
import { embedded, ownership, schema, softDelete, verification } from './shared.js';

const mediaSchema = schema({
  originalFilename: { ...text(255, true), match: /^[^/\\\u0000-\u001f\u007f]+$/u },
  storageProvider: { type: String, enum: ['static', 'cloudinary', 'object-storage', 'external'], required: true },
  storageKey: text(1024, true),
  url: optionalUrl(value => isHttpsUrl(value) || isSitePath(value)),
  mimeType: { ...text(100, true), lowercase: true, match: /^[\w.+-]+\/[\w.+-]+$/ },
  sizeBytes: optionalInteger(0),
  width: optionalInteger(0),
  height: optionalInteger(0),
  alt: text(300),
  caption: text(500),
  category: { type: String, enum: ['event', 'team', 'project', 'campus', 'branding', 'other'], default: 'other', required: true },
  attribution: {
    type: embedded({ credit: text(200), sourceUrl: optionalUrl(), license: text(200), notes: text(2000) }),
    default: () => ({}),
  },
  verificationStatus: verification(),
  ...ownership,
  ...softDelete,
}, 'media');

mediaSchema.pre('validate', function () {
  if (this.storageProvider === 'external' && !isHttpsUrl(this.url)) this.invalidate('url', 'External media requires an HTTPS URL.');
  if (this.url && this.storageProvider !== 'static' && !isHttpsUrl(this.url)) this.invalidate('url', 'Hosted media requires an HTTPS URL.');
});
mediaSchema.index({ storageProvider: 1, storageKey: 1 }, { unique: true });
mediaSchema.index({ category: 1, verificationStatus: 1, deletedAt: 1, createdAt: -1, _id: 1 });

export const Media = mongoose.model('Media', mediaSchema);
