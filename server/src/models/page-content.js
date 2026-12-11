import mongoose from 'mongoose';
import { bounded, order, slug, text } from '../validators/fields.js';
import { cta, embedded, mediaReference, publication, references, requirePublishedRevision, schema, seo, strings } from './shared.js';

const pageSections = {
  home: ['hero', 'highlights', 'intro', 'technical-areas', 'events', 'projects', 'team', 'gallery', 'terminal', 'call-to-action'],
  about: ['hero', 'origin', 'principles', 'affiliation', 'culture', 'highlights', 'call-to-action'],
};

const sectionItem = embedded({
  label: text(140, true),
  value: text(140),
  description: text(1000),
  media: mediaReference(),
  cta: { type: cta, default: null },
});

const section = embedded({
  key: slug(),
  type: { type: String, enum: [...new Set(Object.values(pageSections).flat())], required: true },
  heading: text(180),
  description: text(2500),
  paragraphs: strings(2500, 12),
  media: references('Media', 12),
  items: bounded(sectionItem, 12),
  ctas: bounded(cta, 4),
  visible: { type: Boolean, default: true },
  displayOrder: order(),
});

const pageContentSchema = schema({
  page: { type: String, enum: Object.keys(pageSections), required: true, immutable: true },
  title: text(180, true),
  sections: bounded(section, 16),
  seo: { type: seo, default: () => ({}) },
  ...publication,
}, 'page_contents');

pageContentSchema.pre('validate', function () {
  const keys = new Set();
  for (const [index, section] of (this.sections ?? []).entries()) {
    const path = `sections.${index}`;
    if (!section) {
      this.invalidate(path, 'A section must be a structured object.');
      continue;
    }
    if (!pageSections[this.page]?.includes(section.type)) this.invalidate(`${path}.type`, 'Section type is unavailable on this page.');
    if (keys.has(section.key)) this.invalidate(`${path}.key`, 'Section keys must be unique within a page.');
    keys.add(section.key);
  }
});
requirePublishedRevision(pageContentSchema);
pageContentSchema.index({ page: 1 }, { unique: true });

export const PageContent = mongoose.model('PageContent', pageContentSchema);
