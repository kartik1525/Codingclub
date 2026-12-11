import mongoose from 'mongoose';
import { localDate, slug, text } from '../validators/fields.js';
import { checkDateOrder, ownership, schema } from './shared.js';

const academicSessionSchema = schema({
  name: text(100, true),
  slug: slug(),
  startsOn: localDate(),
  endsOn: localDate(),
  isCurrent: { type: Boolean, default: false, required: true },
  description: text(2500),
  ...ownership,
}, 'academic_sessions');

academicSessionSchema.pre('validate', function () {
  checkDateOrder(this, 'startsOn', 'endsOn');
  if (this.isCurrent && (!this.startsOn || !this.endsOn)) this.invalidate('isCurrent', 'The current session requires a start and end date.');
});
academicSessionSchema.index({ slug: 1 }, { unique: true });
academicSessionSchema.index({ isCurrent: 1 }, { unique: true, partialFilterExpression: { isCurrent: true } });

export const AcademicSession = mongoose.model('AcademicSession', academicSessionSchema);
