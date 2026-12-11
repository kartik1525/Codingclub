import mongoose from 'mongoose';
import { bounded, optionalDate, optionalInteger, optionalUrl, text } from '../validators/fields.js';
import { cta, embedded, mediaReference, publication, requirePublishedRevision, schema, seo } from './shared.js';

export const SITE_SETTINGS_ID = 'site-settings';

export const siteSettingsCollectionOptions = {
  validator: { $jsonSchema: { required: ['_id'], properties: { _id: { enum: [SITE_SETTINGS_ID] } } } },
  validationLevel: 'strict',
  validationAction: 'error',
};

const policy = embedded({
  title: text(160, true),
  sections: bounded(embedded({ heading: text(150), body: text(3500, true) }), 14),
});

const socialLink = embedded({
  platform: text(50, true),
  url: { ...optionalUrl(), required: true },
  verifiedAt: { ...optionalDate(), required: true },
});

const siteSettingsSchema = schema({
  _id: { type: String, enum: [SITE_SETTINGS_ID], default: SITE_SETTINGS_ID, required: true, immutable: true },
  clubName: text(180, true),
  institutionalAffiliation: text(250, true),
  description: text(2500, true),
  tagline: text(160),
  establishmentYear: optionalInteger(1900, 2200),
  officialEmail: { ...text(254, true), match: /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/ },
  whatsappUrl: optionalUrl(),
  socialLinks: bounded(socialLink, 15),
  institutionWebsite: optionalUrl(),
  clubLogo: mediaReference(),
  institutionLogo: mediaReference(),
  defaultSeo: { type: seo, default: () => ({}) },
  membership: {
    type: embedded({
      applicationsAvailable: { type: Boolean, default: false },
      availabilityNotice: text(600),
    }), default: () => ({}),
  },
  footer: {
    type: embedded({ description: text(700), location: text(180), links: bounded(cta, 30) }), default: () => ({}),
  },
  privacyCharter: { type: policy, default: null },
  codeOfConduct: { type: policy, default: null },
  ...publication,
}, 'site_settings', { collectionOptions: siteSettingsCollectionOptions });

requirePublishedRevision(siteSettingsSchema);

export const SiteSettings = mongoose.model('SiteSettings', siteSettingsSchema);
