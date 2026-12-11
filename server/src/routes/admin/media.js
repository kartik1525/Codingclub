import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { getCloudinaryClient } from '../../config/cloudinary.js';
import { requireAuth, requirePermission, requireTrustedOrigin } from '../../middleware/authentication.js';
import { Achievement } from '../../models/achievement.js';
import { AUDIT_ACTIONS } from '../../models/audit-log.js';
import { Event } from '../../models/event.js';
import { Gallery } from '../../models/gallery.js';
import { Media } from '../../models/media.js';
import { PageContent } from '../../models/page-content.js';
import { Project } from '../../models/project.js';
import { SiteSettings } from '../../models/site-settings.js';
import { TeamMember } from '../../models/team.js';
import { adminTransaction } from '../../services/admin-transaction.js';
import { recordAudit } from '../../services/audit.js';
import { assertExpectedVersion, listPaginated } from '../../services/content-lifecycle.js';
import { validateAndSanitizeImage } from '../../services/image-pipeline.js';
import { buildDeliveryUrl, buildDeliveryVariants } from '../../services/media-delivery.js';
import {
  destroyCloudinaryAsset, setCloudinaryAccessMode, uploadImageBuffer,
} from '../../services/media-storage.js';
import {
  assertDocumentExists, countPublishedMediaReferences, findMediaReferences,
} from '../../services/reference-integrity.js';
import { ApiError, sendError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import {
  httpsUrl, isoDateSchema, objectId, optionalText, paginationQuery,
  safeText, sanitizeSearchRegex,
} from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const CATEGORIES = ['event', 'gallery', 'team', 'project', 'campus', 'branding', 'other'];
const VERIFY_STATES = ['pending', 'verified', 'rejected', 'disputed'];
const LIFECYCLE_STATES = ['uploading', 'active', 'archived', 'pending-deletion', 'deleted'];

const uploadFieldsBody = z.strictObject({
  category: z.enum(CATEGORIES).default('other'),
  displayName: optionalText(255),
  alt: optionalText(300),
  caption: optionalText(500),
  credit: optionalText(200),
  sourceUrl: httpsUrl.nullable().optional(),
  license: optionalText(200),
  notes: optionalText(2000),
  associatedEvent: objectId.nullable().optional(),
  allowDuplicate: z.enum(['true', 'false']).optional(),
});

const updateMediaBody = z.strictObject({
  displayName: optionalText(255),
  alt: optionalText(300),
  caption: optionalText(500),
  category: z.enum(CATEGORIES),
  associatedEvent: objectId.nullable(),
  attribution: z.strictObject({
    credit: optionalText(200),
    sourceUrl: httpsUrl.nullable().optional(),
    license: optionalText(200),
    notes: optionalText(2000),
  }),
  version: z.number().int().min(0),
}).partial().refine(body => body.version !== undefined, { message: 'Expected version is required.' });

const verifyMediaBody = z.strictObject({
  verificationStatus: z.enum(VERIFY_STATES),
  verificationNotes: optionalText(1000),
  attribution: z.strictObject({
    credit: optionalText(200),
    sourceUrl: httpsUrl.nullable().optional(),
    license: optionalText(200),
    notes: optionalText(2000),
  }).optional(),
  associatedEvent: objectId.nullable().optional(),
  version: z.number().int().min(0),
});

const versionRequiredBody = z.strictObject({
  version: z.number().int().min(0),
});

function formatAdminMedia(doc, cloudinaryCfg, { includeVariants = false } = {}) {
  const previewUrl = buildDeliveryUrl(doc, 'libraryPreview', { cloudinaryCfg, allowPrivate: true });
  const thumbnailUrl = buildDeliveryUrl(doc, 'thumbnail', { cloudinaryCfg, allowPrivate: true });
  return {
    ...doc,
    previewUrl,
    thumbnailUrl,
    ...(includeVariants ? { previewUrls: buildDeliveryVariants(doc, { cloudinaryCfg, allowPrivate: true }) } : {}),
  };
}

async function collectUsedMediaIds() {
  const [e, g, p, m, pg, a, s] = await Promise.all([
    Event.find({ deletedAt: null }).select('coverMedia posterMedia seo.socialImage').lean(),
    Gallery.find({ deletedAt: null }).select('coverMedia items.media').lean(),
    Project.find({ deletedAt: null }).select('coverMedia additionalMedia seo.socialImage').lean(),
    TeamMember.find({ deletedAt: null }).select('portrait').lean(),
    PageContent.find({ deletedAt: null }).select('sections.media sections.items.media seo.socialImage').lean(),
    Achievement.find({ deletedAt: null }).select('media').lean(),
    SiteSettings.find({ deletedAt: null }).select('clubLogo institutionLogo defaultSeo.socialImage').lean(),
  ]);
  const used = new Set();
  const add = (id) => { if (id) used.add(String(id)); };
  for (const row of e) { add(row.coverMedia); add(row.posterMedia); add(row.seo?.socialImage); }
  for (const row of g) { add(row.coverMedia); (row.items ?? []).forEach(i => add(i.media)); }
  for (const row of p) { add(row.coverMedia); (row.additionalMedia ?? []).forEach(add); add(row.seo?.socialImage); }
  for (const row of m) { add(row.portrait); }
  for (const row of pg) {
    add(row.seo?.socialImage);
    for (const sec of row.sections ?? []) {
      (sec.media ?? []).forEach(add);
      (sec.items ?? []).forEach(item => add(item.media));
    }
  }
  for (const row of a) { (row.media ?? []).forEach(add); }
  for (const row of s) { add(row.clubLogo); add(row.institutionLogo); add(row.defaultSeo?.socialImage); }
  return [...used];
}

function handleMulter(uploadMiddleware) {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds the size limit.'));
        if (err.code === 'LIMIT_FILE_COUNT') return next(new ApiError(400, 'TOO_MANY_FILES', 'Too many files in a single upload request.'));
        return next(new ApiError(400, 'INVALID_UPLOAD', err.message));
      }
      return next(err);
    });
  };
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function runner() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, runner));
  return results;
}

export function adminMediaRoutes(browserAuth, origins, {
  cloudinary: cloudinaryCfg = null,
  mediaLimits = { maxImageSizeMb: 10, maxBatchFiles: 20 },
  nodeEnv = 'development',
} = {}) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);
  const maxBytes = mediaLimits.maxImageSizeMb * 1024 * 1024;
  const maxBatchFiles = mediaLimits.maxBatchFiles;

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: maxBatchFiles, fields: 20, fieldSize: 8192 },
  });

  const uploadLimiter = rateLimit({
    windowMs: 60_000,
    limit: 20,
    identifier: 'media-upload',
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: req => String(req.auth?.account?._id ?? req.ip),
    handler: (_req, res) => sendError(res, 429, 'RATE_LIMITED', 'Too many media upload requests. Try again shortly.'),
  });

  const uploadAuth = [requireAuth(browserAuth), requireTrustedOrigin(origins), browserAuth.requireSessionCsrf, requirePermission('media:upload'), uploadLimiter];

  async function processSingleUpload(file, fields, req, { replacesId = null } = {}) {
    getCloudinaryClient(cloudinaryCfg);
    if (fields.associatedEvent) {
      await assertDocumentExists(Event, fields.associatedEvent, 'event');
    }

    const sanitized = await validateAndSanitizeImage(file.buffer, {
      maxBytes,
      declaredMimeType: file.mimetype,
      originalFilename: file.originalname,
    });

    if (!replacesId && fields.allowDuplicate !== 'true') {
      const existing = await Media.findOne({
        checksum: sanitized.checksum,
        deletedAt: null,
        storageLifecycle: { $in: ['active', 'archived'] },
      }).lean();
      if (existing) {
        return { status: 'duplicate', media: formatAdminMedia(existing, cloudinaryCfg) };
      }
    }

    const uploaded = await uploadImageBuffer({
      buffer: sanitized.buffer,
      category: fields.category,
      accessMode: 'authenticated',
      nodeEnv,
      cloudinaryCfg,
    });

    try {
      const created = await adminTransaction(async (session) => {
        const doc = new Media({
          originalFilename: sanitized.originalFilename,
          displayName: fields.displayName ?? sanitized.originalFilename,
          storageProvider: 'cloudinary',
          storageKey: uploaded.public_id,
          cloudinaryAssetId: uploaded.asset_id ?? null,
          cloudinaryPublicId: uploaded.public_id,
          cloudinaryVersion: uploaded.version ?? 1,
          accessMode: 'authenticated',
          resourceType: 'image',
          format: sanitized.format,
          url: uploaded.secure_url,
          mimeType: sanitized.mimeType,
          sizeBytes: sanitized.storedSizeBytes,
          originalSizeBytes: sanitized.originalSizeBytes,
          storedSizeBytes: sanitized.storedSizeBytes,
          width: sanitized.width,
          height: sanitized.height,
          checksum: sanitized.checksum,
          alt: fields.alt ?? null,
          caption: fields.caption ?? null,
          category: fields.category,
          attribution: {
            credit: fields.credit ?? null,
            sourceUrl: fields.sourceUrl ?? null,
            license: fields.license ?? null,
            notes: fields.notes ?? null,
          },
          associatedEvent: fields.associatedEvent ?? null,
          verificationStatus: 'pending',
          storageLifecycle: 'active',
          replaces: replacesId,
          createdBy: req.auth.account._id,
          updatedBy: req.auth.account._id,
        });
        await doc.save({ session });

        if (replacesId) {
          await Media.updateOne(
            { _id: replacesId, deletedAt: null },
            { $set: { replacedBy: doc._id, updatedBy: req.auth.account._id } },
            { session },
          );
        }

        await recordAudit({
          action: replacesId ? AUDIT_ACTIONS.MEDIA_REPLACE : AUDIT_ACTIONS.MEDIA_UPLOAD,
          actor: req.auth.account._id,
          targetType: 'media',
          targetId: doc._id,
          requestId: req.id,
          summary: {
            category: doc.category,
            verificationStatus: doc.verificationStatus,
            storageLifecycle: doc.storageLifecycle,
          },
        }, session);

        return doc.toObject();
      });

      return { status: 'created', media: formatAdminMedia(created, cloudinaryCfg, { includeVariants: true }) };
    } catch (dbError) {
      // Compensating cleanup: remove orphaned Cloudinary asset if MongoDB transaction failed
      await destroyCloudinaryAsset({
        publicId: uploaded.public_id,
        accessMode: 'authenticated',
        cloudinaryCfg,
      }).catch(() => {});
      throw dbError;
    }
  }

  router.get('/', ...guards.read('media:read'), async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(CATEGORIES).optional(),
      verificationStatus: z.enum(VERIFY_STATES).optional(),
      storageLifecycle: z.enum(LIFECYCLE_STATES).optional(),
      uploadedBy: objectId.optional(),
      uploadedFrom: isoDateSchema.optional(),
      uploadedTo: isoDateSchema.optional(),
      usage: z.enum(['used', 'unused']).optional(),
      search: z.string().trim().max(100).optional(),
      sort: z.enum(['createdAt', 'originalFilename', 'sizeBytes']).default('createdAt'),
      order: z.enum(['asc', 'desc']).default('desc'),
    }).parse(req.query);

    const filter = { deletedAt: null };
    if (q.category) filter.category = q.category;
    if (q.verificationStatus) filter.verificationStatus = q.verificationStatus;
    if (q.storageLifecycle) filter.storageLifecycle = q.storageLifecycle;
    if (q.uploadedBy) filter.createdBy = q.uploadedBy;
    if (q.uploadedFrom || q.uploadedTo) {
      filter.createdAt = {};
      if (q.uploadedFrom) filter.createdAt.$gte = q.uploadedFrom;
      if (q.uploadedTo) filter.createdAt.$lte = q.uploadedTo;
    }
    if (q.usage) {
      const usedIds = await collectUsedMediaIds();
      filter._id = q.usage === 'used' ? { $in: usedIds } : { $nin: usedIds };
    }
    if (q.search) {
      const rx = new RegExp(sanitizeSearchRegex(q.search), 'i');
      filter.$or = [{ originalFilename: rx }, { displayName: rx }, { caption: rx }, { alt: rx }];
    }

    const dir = q.order === 'asc' ? 1 : -1;
    const { items, pagination } = await listPaginated(Media, filter, {
      page: q.page,
      limit: q.limit,
      sort: { [q.sort]: dir, _id: dir },
    });
    return sendPaginated(res, items.map(item => formatAdminMedia(item, cloudinaryCfg)), pagination);
  });

  router.post('/upload', ...uploadAuth, handleMulter(upload.single('file')), async (req, res) => {
    if (!req.file) throw new ApiError(400, 'MISSING_FILE', 'Attach an image file in the "file" field.');
    const fields = uploadFieldsBody.parse(req.body ?? {});
    try {
      const outcome = await processSingleUpload(req.file, fields, req);
      return sendSuccess(res, outcome, outcome.status === 'created' ? 201 : 200);
    } catch (error) {
      await recordAudit({
        action: AUDIT_ACTIONS.MEDIA_UPLOAD_FAILED,
        actor: req.auth.account._id,
        targetType: 'media',
        requestId: req.id,
        outcome: 'failed',
        summary: { category: fields.category },
      }).catch(() => {});
      throw error;
    }
  });

  router.post('/upload/bulk', ...uploadAuth, handleMulter(upload.array('files', maxBatchFiles)), async (req, res) => {
    const files = req.files ?? [];
    if (files.length === 0) throw new ApiError(400, 'MISSING_FILES', 'Attach one or more image files in the "files" field.');
    getCloudinaryClient(cloudinaryCfg);
    const fields = uploadFieldsBody.parse(req.body ?? {});

    const results = await mapWithConcurrency(files, 3, async (file, index) => {
      try {
        const outcome = await processSingleUpload(file, fields, req);
        return { index, originalFilename: file.originalname, ...outcome };
      } catch (error) {
        return {
          index,
          originalFilename: file.originalname,
          status: 'failed',
          error: {
            code: error instanceof ApiError ? error.code : 'UPLOAD_FAILED',
            message: error instanceof ApiError ? error.message : 'Unable to upload this image.',
          },
        };
      }
    });

    const uploadedCount = results.filter(r => r.status === 'created').length;
    const duplicateCount = results.filter(r => r.status === 'duplicate').length;
    const failedCount = results.filter(r => r.status === 'failed').length;
    const status = uploadedCount > 0 || duplicateCount > 0 ? (failedCount > 0 ? 207 : 201) : 400;

    return sendSuccess(res, { uploadedCount, duplicateCount, failedCount, results }, status);
  });

  router.get('/:id', ...guards.read('media:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Media.findOne({ _id: id, deletedAt: null }).lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
    return sendSuccess(res, formatAdminMedia(doc, cloudinaryCfg, { includeVariants: true }));
  });

  router.patch('/:id', ...guards.mutate('media:update', updateMediaBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, ...data } = req.input;
    const doc = await adminTransaction(async (session) => {
      if (data.associatedEvent) {
        await assertDocumentExists(Event, data.associatedEvent, 'event', { session });
      }
      const media = await Media.findOne({ _id: id, deletedAt: null }).session(session);
      if (!media) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      assertExpectedVersion(media, version);
      const changedFields = Object.keys(data);
      for (const key of changedFields) media.set(key, data[key]);
      media.updatedBy = req.auth.account._id;
      await media.save({ session });
      await recordAudit({
        action: AUDIT_ACTIONS.MEDIA_UPDATE,
        actor: req.auth.account._id,
        targetType: 'media',
        targetId: media._id,
        requestId: req.id,
        summary: { changedFields, verificationStatus: media.verificationStatus },
      }, session);
      return media.toObject();
    });
    return sendSuccess(res, formatAdminMedia(doc, cloudinaryCfg, { includeVariants: true }));
  });

  router.post('/:id/verify', ...guards.mutate('media:verify', verifyMediaBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const { version, verificationStatus, verificationNotes, attribution, associatedEvent } = req.input;

    const updated = await adminTransaction(async (session) => {
      if (associatedEvent) await assertDocumentExists(Event, associatedEvent, 'event', { session });
      const media = await Media.findOne({ _id: id, deletedAt: null }).session(session);
      if (!media) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      assertExpectedVersion(media, version);
      media.verificationStatus = verificationStatus;
      media.verificationNotes = verificationNotes ?? media.verificationNotes;
      if (attribution) media.attribution = attribution;
      if (associatedEvent !== undefined) media.associatedEvent = associatedEvent;
      // Note: attribution verification does NOT automatically make unpublished media public;
      // public visibility is promoted only during authorized content publication.
      media.verifiedAt = verificationStatus === 'verified' ? new Date() : null;
      media.verifiedBy = verificationStatus === 'verified' ? req.auth.account._id : null;
      media.updatedBy = req.auth.account._id;
      await media.save({ session });

      await recordAudit({
        action: AUDIT_ACTIONS.MEDIA_VERIFY,
        actor: req.auth.account._id,
        targetType: 'media',
        targetId: media._id,
        requestId: req.id,
        summary: { verificationStatus },
      }, session);

      return media.toObject();
    });

    return sendSuccess(res, formatAdminMedia(updated, cloudinaryCfg, { includeVariants: true }));
  });

  router.post(
    '/:id/replace',
    requireAuth(browserAuth),
    requireTrustedOrigin(origins),
    browserAuth.requireSessionCsrf,
    requirePermission('media:replace'),
    uploadLimiter,
    handleMulter(upload.single('file')),
    async (req, res) => {
      const id = objectId.parse(req.params.id);
      if (!req.file) throw new ApiError(400, 'MISSING_FILE', 'Attach a replacement image file in the "file" field.');
      const version = z.coerce.number().int().min(0).parse(req.body?.version);
      const oldMedia = await Media.findOne({ _id: id, deletedAt: null }).lean();
      if (!oldMedia) throw new ApiError(404, 'NOT_FOUND', 'Target media record not found.');
      assertExpectedVersion(oldMedia, version);

      const fields = uploadFieldsBody.parse({
        category: req.body?.category ?? oldMedia.category,
        displayName: req.body?.displayName ?? oldMedia.displayName,
        alt: req.body?.alt ?? oldMedia.alt,
        caption: req.body?.caption ?? oldMedia.caption,
        credit: req.body?.credit ?? oldMedia.attribution?.credit,
        sourceUrl: req.body?.sourceUrl ?? oldMedia.attribution?.sourceUrl,
        license: req.body?.license ?? oldMedia.attribution?.license,
        notes: req.body?.notes ?? oldMedia.attribution?.notes,
        associatedEvent: req.body?.associatedEvent ?? (oldMedia.associatedEvent ? String(oldMedia.associatedEvent) : null),
        allowDuplicate: 'true',
      });

      const outcome = await processSingleUpload(req.file, fields, req, { replacesId: oldMedia._id });
      return sendSuccess(res, { replacedMediaId: String(oldMedia._id), replacement: outcome.media }, 201);
    },
  );

  router.post('/:id/archive', ...guards.mutate('media:archive', versionRequiredBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const media = await Media.findOne({ _id: id, deletedAt: null }).session(session);
      if (!media) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      assertExpectedVersion(media, req.input.version);
      if (media.storageLifecycle === 'archived') {
        throw new ApiError(409, 'INVALID_STATE', 'This media record is already archived.');
      }
      const publishedCount = await countPublishedMediaReferences(id, { session });
      if (publishedCount > 0) {
        throw new ApiError(409, 'RESOURCE_IN_USE', `Media is used by ${publishedCount} published resource(s). Unpublish or replace references before archiving.`);
      }
      media.storageLifecycle = 'archived';
      media.archivedAt = new Date();
      media.archivedBy = req.auth.account._id;
      media.updatedBy = req.auth.account._id;
      await media.save({ session });

      await recordAudit({
        action: AUDIT_ACTIONS.MEDIA_ARCHIVE,
        actor: req.auth.account._id,
        targetType: 'media',
        targetId: media._id,
        requestId: req.id,
        summary: { storageLifecycle: 'archived' },
      }, session);
      return media.toObject();
    });
    return sendSuccess(res, formatAdminMedia(doc, cloudinaryCfg));
  });

  router.post('/:id/restore', ...guards.mutate('media:restore', versionRequiredBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await adminTransaction(async (session) => {
      const media = await Media.findOne({ _id: id, deletedAt: null }).session(session);
      if (!media) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      assertExpectedVersion(media, req.input.version);
      if (media.storageLifecycle !== 'archived') {
        throw new ApiError(409, 'INVALID_STATE', 'Only archived media can be restored.');
      }
      media.storageLifecycle = 'active';
      media.archivedAt = null;
      media.archivedBy = null;
      media.updatedBy = req.auth.account._id;
      await media.save({ session });

      await recordAudit({
        action: AUDIT_ACTIONS.MEDIA_RESTORE,
        actor: req.auth.account._id,
        targetType: 'media',
        targetId: media._id,
        requestId: req.id,
        summary: { storageLifecycle: 'active' },
      }, session);
      return media.toObject();
    });
    return sendSuccess(res, formatAdminMedia(doc, cloudinaryCfg));
  });

  router.delete('/:id', ...guards.mutate('media:delete', versionRequiredBody), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const target = await adminTransaction(async (session) => {
      const media = await Media.findOne({ _id: id, deletedAt: null }).session(session);
      if (!media) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
      assertExpectedVersion(media, req.input.version);

      const refs = await findMediaReferences(id, { session });
      if (refs.total > 0) {
        throw new ApiError(409, 'RESOURCE_IN_USE', `Media is referenced by ${refs.total} active or historical record(s) and cannot be deleted.`);
      }

      if (media.storageProvider === 'cloudinary') {
        media.storageLifecycle = 'pending-deletion';
      } else {
        media.storageLifecycle = 'deleted';
        media.deletedAt = new Date();
        media.deletedBy = req.auth.account._id;
      }
      media.updatedBy = req.auth.account._id;
      await media.save({ session });
      return media.toObject();
    });

    if (target.storageProvider === 'cloudinary' && target.cloudinaryPublicId) {
      await destroyCloudinaryAsset({
        publicId: target.cloudinaryPublicId,
        accessMode: target.accessMode === 'authenticated' ? 'authenticated' : 'upload',
        cloudinaryCfg,
      });

      await adminTransaction(async (session) => {
        await Media.updateOne(
          { _id: target._id },
          {
            $set: {
              storageLifecycle: 'deleted',
              deletedAt: new Date(),
              deletedBy: req.auth.account._id,
              updatedBy: req.auth.account._id,
            },
          },
          { session },
        );
        await recordAudit({
          action: AUDIT_ACTIONS.MEDIA_DELETE,
          actor: req.auth.account._id,
          targetType: 'media',
          targetId: target._id,
          requestId: req.id,
          summary: { storageLifecycle: 'deleted' },
        }, session);
      });
    } else {
      await recordAudit({
        action: AUDIT_ACTIONS.MEDIA_DELETE,
        actor: req.auth.account._id,
        targetType: 'media',
        targetId: target._id,
        requestId: req.id,
        summary: { storageLifecycle: 'deleted' },
      });
    }

    return sendSuccess(res, { deleted: true, id: String(target._id) });
  });

  router.get('/:id/references', ...guards.read('media:read'), async (req, res) => {
    const id = objectId.parse(req.params.id);
    const doc = await Media.findOne({ _id: id, deletedAt: null }).select('_id').lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Media record not found.');
    const refs = await findMediaReferences(id);
    return sendSuccess(res, { mediaId: id, ...refs });
  });

  return router;
}
