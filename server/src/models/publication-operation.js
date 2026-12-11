import mongoose from 'mongoose';
import { CONTENT_TYPES, reference, schema } from './shared.js';
import { text } from '../validators/fields.js';

const publicationOperationSchema = schema({
  contentType: { type: String, enum: CONTENT_TYPES, required: true, immutable: true },
  contentId: { ...text(100, true), immutable: true },
  targetVersion: { type: Number, min: 0, default: null },
  status: { type: String, enum: ['preparing', 'committed', 'failed'], default: 'preparing', required: true },
  mediaIds: { type: [String], default: [] },
  actor: { ...reference('Administrator'), required: true, immutable: true },
  errorCode: { ...text(80), default: null },
}, 'publication_operations');

publicationOperationSchema.index({ contentType: 1, contentId: 1, createdAt: -1 });

export const PublicationOperation = mongoose.model('PublicationOperation', publicationOperationSchema);
