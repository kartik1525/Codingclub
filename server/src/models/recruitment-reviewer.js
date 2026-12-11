import mongoose from 'mongoose';
import { bounded, text } from '../validators/fields.js';
import { reference, schema } from './shared.js';

export const REVIEWER_CAPABILITIES = [
  'view', 'review', 'evaluate', 'shortlist', 'interview', 'decide', 'export', 'manage',
];

const recruitmentReviewerSchema = schema({
  drive: { ...reference('RecruitmentDrive'), required: true },
  administrator: { ...reference('Administrator'), required: true },
  roleLabel: text(80),
  capabilities: bounded({ type: String, enum: REVIEWER_CAPABILITIES, required: true }, 10),
  isActive: { type: Boolean, default: true, required: true },
  assignedBy: { ...reference('Administrator'), required: true },
}, 'recruitment_reviewer_assignments');

recruitmentReviewerSchema.index({ drive: 1, administrator: 1 }, { unique: true });
recruitmentReviewerSchema.index({ administrator: 1, isActive: 1 });

export const RecruitmentReviewerAssignment = mongoose.model('RecruitmentReviewerAssignment', recruitmentReviewerSchema);
