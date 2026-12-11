import mongoose from 'mongoose';
import { bounded, order, slug, text } from '../validators/fields.js';
import { embedded, publication, requirePublishedRevision, schema, strings } from './shared.js';

const activity = embedded({ title: text(150, true), description: text(2000, true) });

const technicalAreaSchema = schema({
  name: text(150, true),
  shortName: text(80),
  slug: slug(),
  summary: text(500, true),
  overview: text(8000),
  icon: { ...text(50, true), match: /^[a-z][a-z0-9-]*$/ },
  topics: strings(160, 30),
  tools: strings(120, 30),
  learningActivities: bounded(activity, 25),
  contributionOpportunities: bounded(activity, 25),
  displayOrder: order(),
  ...publication,
}, 'technical_areas');

requirePublishedRevision(technicalAreaSchema, { requiresListing: true });
technicalAreaSchema.index({ slug: 1 }, { unique: true });
technicalAreaSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.displayOrder': 1, _id: 1 });

export const TechnicalArea = mongoose.model('TechnicalArea', technicalAreaSchema);
