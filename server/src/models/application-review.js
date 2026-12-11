import mongoose from 'mongoose';
import { bounded, slug, text } from '../validators/fields.js';
import { embedded, reference, schema } from './shared.js';

export const RECOMMENDATIONS = ['strong_yes', 'yes', 'neutral', 'no', 'strong_no'];

const scoreItemSchema = embedded({
  criterionKey: { ...slug(), required: true },
  criterionName: text(120, true),
  score: { type: Number, min: 0, max: 100, required: true },
  maxScore: { type: Number, min: 1, max: 100, required: true },
  weight: { type: Number, min: 0.1, max: 10, default: 1 },
  comment: text(800),
});

const applicationReviewSchema = schema({
  application: { ...reference('RecruitmentApplication'), required: true },
  drive: { ...reference('RecruitmentDrive'), required: true },
  reviewer: { ...reference('Administrator'), required: true },
  criteriaVersion: { type: Number, min: 1, default: 1, required: true },
  scores: bounded(scoreItemSchema, 20),
  totalWeightedScore: { type: Number, min: 0, default: 0, required: true },
  maxPossibleScore: { type: Number, min: 0, default: 0, required: true },
  overallComment: text(2500),
  recommendation: { type: String, enum: RECOMMENDATIONS, default: 'neutral' },
  submittedAt: { type: Date, default: Date.now, required: true },
}, 'application_reviews');

applicationReviewSchema.index({ application: 1, reviewer: 1 }, { unique: true });
applicationReviewSchema.index({ drive: 1, reviewer: 1 });

export const ApplicationReview = mongoose.model('ApplicationReview', applicationReviewSchema);
