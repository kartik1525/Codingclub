import mongoose from 'mongoose';
import { SITE_SETTINGS_ID } from './site-settings.js';
import { text } from '../validators/fields.js';
import { CONTENT_TYPES, reference, schema } from './shared.js';

const contentRevisionSchema = schema({
  contentType: { type: String, enum: CONTENT_TYPES, required: true, immutable: true },
  contentId: { ...text(100, true), immutable: true },
  version: { type: Number, min: 1, required: true, immutable: true, validate: Number.isSafeInteger },
  schemaVersion: { type: Number, min: 1, default: 1, immutable: true, validate: Number.isSafeInteger },
  // Only the publishing service may build this from a validated and allowlisted draft.
  snapshot: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
    immutable: true,
    validate: {
      validator(value) {
        return value != null && Object.getPrototypeOf(value) === Object.prototype &&
          Buffer.byteLength(JSON.stringify(value), 'utf8') <= 256 * 1024;
      },
      message: 'A snapshot must be a plain object of at most 256 KiB.',
    },
  },
  createdBy: { ...reference('Administrator'), immutable: true, select: false },
}, 'content_revisions', { timestamps: { createdAt: true, updatedAt: false } });

contentRevisionSchema.pre('validate', function () {
  const validId = this.contentType === 'siteSettings'
    ? this.contentId === SITE_SETTINGS_ID
    : /^[a-f\d]{24}$/.test(this.contentId);
  if (!validId) this.invalidate('contentId', 'Invalid content ID for this collection.');
});
contentRevisionSchema.index({ contentType: 1, contentId: 1, version: -1 }, { unique: true });

export const ContentRevision = mongoose.model('ContentRevision', contentRevisionSchema);
