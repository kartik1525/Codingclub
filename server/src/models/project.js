import mongoose from 'mongoose';
import { bounded, optionalDate, optionalInteger, optionalUrl, order, slug, text } from '../validators/fields.js';
import { embedded, mediaReference, publication, reference, references, requirePublishedRevision, schema, seo, strings, verification } from './shared.js';

const link = embedded({
  url: optionalUrl(),
  verificationStatus: verification(),
  verifiedAt: optionalDate(),
});

const contributor = embedded({
  name: text(150, true),
  member: reference('TeamMember'),
});

const projectSchema = schema({
  title: text(180, true),
  slug: slug(),
  summary: text(500, true),
  description: text(12_000),
  context: text(3000),
  category: { type: String, enum: ['web', 'hackathon', 'community', 'other'], required: true },
  year: optionalInteger(1900, 2200),
  technologyStack: strings(80, 30),
  contributors: bounded(contributor, 30),
  coverMedia: mediaReference(),
  additionalMedia: references('Media', 30),
  repository: { type: link, default: null },
  demonstration: { type: link, default: null },
  developmentStatus: {
    type: String, enum: ['concept', 'prototype', 'in-development', 'active', 'maintained', 'retired'], default: 'concept', required: true,
  },
  featured: { type: Boolean, default: false },
  displayOrder: order(),
  seo: { type: seo, default: () => ({}) },
  ...publication,
}, 'projects');

projectSchema.pre('validate', function () {
  for (const name of ['repository', 'demonstration']) {
    if (this[name]?.verificationStatus === 'verified' && !this[name].url) this.invalidate(`${name}.url`, 'A verified link requires a URL.');
  }
});
requirePublishedRevision(projectSchema, { requiresListing: true });
projectSchema.index({ slug: 1 }, { unique: true });
projectSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.featured': 1, 'publishedListing.displayOrder': 1, _id: 1 });
projectSchema.index({ publicationStatus: 1, deletedAt: 1, 'publishedListing.category': 1, 'publishedListing.displayOrder': 1, _id: 1 });

export const Project = mongoose.model('Project', projectSchema);
