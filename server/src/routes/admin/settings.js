import { Router } from 'express';
import { z } from 'zod';
import { hasPermission } from '../../constants/permissions.js';
import { AUDIT_ACTIONS } from '../../models/audit-log.js';
import { SITE_SETTINGS_ID, SiteSettings } from '../../models/site-settings.js';
import { adminTransaction } from '../../services/admin-transaction.js';
import { recordAudit } from '../../services/audit.js';
import { assertExpectedVersion } from '../../services/content-lifecycle.js';
import { prepareExternalPublicMedia, prepareMediaForPublication, validateMediaReferences } from '../../services/reference-integrity.js';
import { createRevision, getRevision, listRevisions } from '../../services/revisions.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import { email } from '../../validators/auth.js';
import {
  ctaSchema, httpsUrl, objectId, optionalText, paginationQuery, rollbackBody, safeText, seoSchema, versionBody,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const SENSITIVE_FIELDS = new Set([
  'clubName', 'institutionalAffiliation', 'officialEmail', 'institutionWebsite',
  'clubLogo', 'institutionLogo', 'privacyCharter', 'codeOfConduct',
]);

const policySchema = z.strictObject({
  title: safeText(160),
  sections: z.array(z.strictObject({
    heading: optionalText(150),
    body: safeText(3500),
  })).max(14),
});

const socialLinkSchema = z.strictObject({
  platform: safeText(50),
  url: httpsUrl,
  verifiedAt: z.coerce.date(),
});

const settingsPatchBody = z.strictObject({
  clubName: safeText(180),
  institutionalAffiliation: safeText(250),
  description: safeText(2500),
  tagline: optionalText(160),
  establishmentYear: z.number().int().min(1900).max(2200).nullable(),
  officialEmail: email,
  whatsappUrl: httpsUrl.nullable(),
  socialLinks: z.array(socialLinkSchema).max(15),
  institutionWebsite: httpsUrl.nullable(),
  clubLogo: objectId.nullable(),
  institutionLogo: objectId.nullable(),
  defaultSeo: seoSchema,
  membership: z.strictObject({
    applicationsAvailable: z.boolean().optional(),
    availabilityNotice: optionalText(600),
  }),
  footer: z.strictObject({
    description: optionalText(700),
    location: optionalText(180),
    links: z.array(ctaSchema).max(30).optional(),
  }),
  privacyCharter: policySchema.nullable(),
  codeOfConduct: policySchema.nullable(),
  version: z.number().int().min(0),
}).partial();

function buildSettingsSnapshot(doc) {
  return {
    clubName: doc.clubName,
    institutionalAffiliation: doc.institutionalAffiliation,
    description: doc.description,
    tagline: doc.tagline ?? null,
    establishmentYear: doc.establishmentYear ?? null,
    officialEmail: doc.officialEmail,
    whatsappUrl: doc.whatsappUrl ?? null,
    socialLinks: JSON.parse(JSON.stringify(doc.socialLinks ?? [])),
    institutionWebsite: doc.institutionWebsite ?? null,
    clubLogo: doc.clubLogo ? String(doc.clubLogo) : null,
    institutionLogo: doc.institutionLogo ? String(doc.institutionLogo) : null,
    defaultSeo: doc.defaultSeo ? JSON.parse(JSON.stringify(doc.defaultSeo)) : {},
    membership: doc.membership ? JSON.parse(JSON.stringify(doc.membership)) : {},
    footer: doc.footer ? JSON.parse(JSON.stringify(doc.footer)) : {},
    privacyCharter: doc.privacyCharter ? JSON.parse(JSON.stringify(doc.privacyCharter)) : null,
    codeOfConduct: doc.codeOfConduct ? JSON.parse(JSON.stringify(doc.codeOfConduct)) : null,
  };
}

export function adminSettingsRoutes(browserAuth, origins, { cloudinary = null } = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('settings:read'), async (_req, res) => {
    const doc = await SiteSettings.findById(SITE_SETTINGS_ID).lean();
    return sendSuccess(res, doc ?? null);
  });

  router.patch('/', ...guards.mutate('settings:update', settingsPatchBody), async (req, res) => {
    const { version, ...data } = req.input;
    const changedFields = Object.keys(data);
    const touchesSensitive = changedFields.some(field => SENSITIVE_FIELDS.has(field));
    if (touchesSensitive && !hasPermission(req.auth.account.role, 'settings:manage')) {
      throw new ApiError(403, 'FORBIDDEN', 'Modifying institutional identity or policy settings requires SUPER_ADMIN permission.');
    }

    const doc = await adminTransaction(async (session) => {
      await validateMediaReferences([data.clubLogo, data.institutionLogo, data.defaultSeo?.socialImage], { session });
      let settings = await SiteSettings.findById(SITE_SETTINGS_ID).session(session);
      if (!settings) {
        if (!hasPermission(req.auth.account.role, 'settings:manage')) {
          throw new ApiError(403, 'FORBIDDEN', 'Initial site settings creation requires SUPER_ADMIN permission.');
        }
        settings = new SiteSettings({
          _id: SITE_SETTINGS_ID,
          ...data,
          publicationStatus: 'draft',
          createdBy: req.auth.account._id,
          updatedBy: req.auth.account._id,
        });
      } else {
        assertExpectedVersion(settings, version);
        for (const key of changedFields) settings.set(key, data[key]);
        settings.updatedBy = req.auth.account._id;
      }
      await settings.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.SETTINGS_UPDATE,
        actor: req.auth.account._id,
        targetType: 'siteSettings',
        targetId: SITE_SETTINGS_ID,
        requestId: req.id,
        summary: { contentType: 'siteSettings', changedFields: changedFields.slice(0, 50) },
      }, session);
      return settings.toObject();
    });
    return sendSuccess(res, doc);
  });

  router.post('/publish', ...guards.mutate('settings:update', versionBody), async (req, res) => {
    const current = await SiteSettings.findById(SITE_SETTINGS_ID).lean();
    if (!current) throw new ApiError(404, 'NOT_FOUND', 'Site settings have not been initialized.');
    assertExpectedVersion(current, req.input.version);
    await prepareExternalPublicMedia([current.clubLogo, current.institutionLogo, current.defaultSeo?.socialImage], { cloudinaryCfg: cloudinary });

    const result = await adminTransaction(async (session) => {
      const settings = await SiteSettings.findById(SITE_SETTINGS_ID).session(session);
      if (!settings) throw new ApiError(404, 'NOT_FOUND', 'Site settings have not been initialized.');
      assertExpectedVersion(settings, req.input.version);

      await prepareMediaForPublication(
        [settings.clubLogo, settings.institutionLogo, settings.defaultSeo?.socialImage],
        { session },
      );

      const snapshot = buildSettingsSnapshot(settings);
      const revision = await createRevision({
        contentType: 'siteSettings',
        contentId: SITE_SETTINGS_ID,
        snapshot,
        actorId: req.auth.account._id,
      }, session);

      settings.publicationStatus = 'published';
      settings.publishedRevision = revision._id;
      settings.publishedAt = new Date();
      settings.publishedBy = req.auth.account._id;
      settings.updatedBy = req.auth.account._id;
      await settings.save({ session });

      await recordAudit({
        action: AUDIT_ACTIONS.SETTINGS_PUBLISH,
        actor: req.auth.account._id,
        targetType: 'siteSettings',
        targetId: SITE_SETTINGS_ID,
        requestId: req.id,
        summary: { contentType: 'siteSettings', version: revision.version, publicationStatus: 'published' },
      }, session);

      return { document: settings.toObject(), revision: { _id: revision._id, version: revision.version } };
    });
    return sendSuccess(res, result);
  });

  router.get('/revisions', ...guards.read('settings:read'), async (req, res) => {
    const { items, pagination } = await listRevisions('siteSettings', SITE_SETTINGS_ID, paginationQuery.parse(req.query));
    return sendPaginated(res, items, pagination);
  });

  router.get('/revisions/:revisionId', ...guards.read('settings:read'), async (req, res) => {
    const revisionId = objectId.parse(req.params.revisionId);
    return sendSuccess(res, await getRevision('siteSettings', SITE_SETTINGS_ID, revisionId));
  });

  router.post('/rollback', ...guards.mutate('settings:manage', rollbackBody), async (req, res) => {
    const revision = await getRevision('siteSettings', SITE_SETTINGS_ID, req.input.revisionId);
    const result = await adminTransaction(async (session) => {
      const settings = await SiteSettings.findById(SITE_SETTINGS_ID).session(session);
      if (!settings) throw new ApiError(404, 'NOT_FOUND', 'Site settings have not been initialized.');
      assertExpectedVersion(settings, req.input.version);

      await validateMediaReferences(
        [revision.snapshot.clubLogo, revision.snapshot.institutionLogo, revision.snapshot.defaultSeo?.socialImage],
        { session },
      );

      for (const [key, value] of Object.entries(revision.snapshot)) {
        settings.set(key, value);
      }
      settings.updatedBy = req.auth.account._id;
      await settings.save({ session });

      await recordAudit({
        action: AUDIT_ACTIONS.SETTINGS_ROLLBACK,
        actor: req.auth.account._id,
        targetType: 'siteSettings',
        targetId: SITE_SETTINGS_ID,
        requestId: req.id,
        summary: { contentType: 'siteSettings', fromVersion: revision.version },
      }, session);

      return { document: settings.toObject(), restoredFromVersion: revision.version };
    });
    return sendSuccess(res, result);
  });

  return router;
}
