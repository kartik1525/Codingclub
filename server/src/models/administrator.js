import mongoose from 'mongoose';
import { ACCOUNT_STATUSES, ROLES } from '../constants/permissions.js';
import { optionalDate, text } from '../validators/fields.js';
import { reference, schema } from './shared.js';

const administratorSchema = schema({
  fullName: text(150, true),
  email: { ...text(254, true), lowercase: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  passwordHash: { ...text(512, true), match: /^\$argon2id\$/, select: false },
  role: { type: String, enum: ROLES, required: true },
  status: { type: String, enum: ACCOUNT_STATUSES, default: 'active', required: true },
  teamMember: reference('TeamMember'),
  mustChangePassword: { type: Boolean, default: true, required: true },
  authVersion: { type: Number, min: 0, default: 0, required: true, select: false },
  bootstrap: { type: Boolean, default: false, immutable: true, required: true, select: false },
  lastLoginAt: optionalDate(),
  passwordChangedAt: optionalDate(),
  createdBy: { ...reference('Administrator'), immutable: true },
  deactivatedAt: optionalDate(),
  deactivatedBy: reference('Administrator'),
}, 'administrators');

administratorSchema.index({ email: 1 }, { unique: true });
administratorSchema.index({ bootstrap: 1 }, { unique: true, partialFilterExpression: { bootstrap: true } });
administratorSchema.index({ status: 1, role: 1, _id: 1 });

function hideInternalFields(_doc, result) {
  delete result.passwordHash;
  delete result.authVersion;
  delete result.bootstrap;
  return result;
}
administratorSchema.set('toJSON', { transform: hideInternalFields });

export const Administrator = mongoose.model('Administrator', administratorSchema);
