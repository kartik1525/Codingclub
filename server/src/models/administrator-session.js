import mongoose from 'mongoose';
import { text } from '../validators/fields.js';
import { reference, schema } from './shared.js';

const administratorSessionSchema = schema({
  administrator: { ...reference('Administrator', true), immutable: true },
  tokenHash: { ...text(64, true), match: /^[a-f0-9]{64}$/, immutable: true, select: false },
  authVersion: { type: Number, min: 0, required: true, immutable: true, select: false },
  lastActivityAt: { type: Date, required: true },
  idleExpiresAt: { type: Date, required: true },
  absoluteExpiresAt: { type: Date, required: true, immutable: true },
  revokedAt: { type: Date, default: null },
  device: text(120),
}, 'administrator_sessions', { timestamps: { createdAt: true, updatedAt: false } });

administratorSessionSchema.pre('validate', function () {
  if (this.idleExpiresAt > this.absoluteExpiresAt) this.invalidate('idleExpiresAt', 'Idle expiration cannot exceed absolute expiration.');
});
administratorSessionSchema.index({ tokenHash: 1 }, { unique: true });
administratorSessionSchema.index({ idleExpiresAt: 1 }, { expireAfterSeconds: 0 });
administratorSessionSchema.index({ administrator: 1, revokedAt: 1, createdAt: -1, _id: -1 });

export const AdministratorSession = mongoose.model('AdministratorSession', administratorSessionSchema);
