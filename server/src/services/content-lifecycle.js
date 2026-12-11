import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { PublicationOperation } from '../models/publication-operation.js';
import { adminTransaction } from './admin-transaction.js';
import { recordAudit } from './audit.js';
import { assertNoBlockingReferences } from './reference-integrity.js';
import { createRevision, getRevision } from './revisions.js';
import { ApiError } from '../utils/api-response.js';

export function assertExpectedVersion(doc, expectedVersion) {
  if (expectedVersion !== undefined && doc.__v !== expectedVersion) {
    throw new ApiError(409, 'CONFLICT', 'This record was modified by another administrator. Reload and try again.');
  }
}

export function buildPagination(page, limit, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function listPaginated(Model, filter, { page = 1, limit = 20, sort = { updatedAt: -1, _id: -1 }, select } = {}) {
  const skip = (page - 1) * limit;
  const query = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (select) query.select(select);
  const [items, total] = await Promise.all([query.lean(), Model.countDocuments(filter)]);
  return { items, pagination: buildPagination(page, limit, total) };
}

export async function createDraft({ Model, contentType, data, auth, requestId, validateRefs }) {
  return adminTransaction(async (session) => {
    if (validateRefs) await validateRefs(data, session);
    const doc = new Model({
      ...data,
      publicationStatus: 'draft',
      createdBy: auth.account._id,
      updatedBy: auth.account._id,
    });
    await doc.save({ session });
    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_CREATE,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, publicationStatus: doc.publicationStatus },
    }, session);
    return doc.toObject();
  });
}

export async function updateDraft({ Model, contentType, id, data, expectedVersion, auth, requestId, validateRefs }) {
  return adminTransaction(async (session) => {
    const doc = await Model.findOne({ _id: id, deletedAt: null }).session(session);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
    assertExpectedVersion(doc, expectedVersion);
    if (doc.publicationStatus === 'archived') {
      throw new ApiError(409, 'ARCHIVED_CONTENT', 'Restore archived content before editing it.');
    }

    if (validateRefs) await validateRefs(data, session, doc);
    const changedFields = Object.keys(data);
    for (const key of changedFields) {
      doc.set(key, data[key]);
    }
    doc.updatedBy = auth.account._id;
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_UPDATE,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, changedFields: changedFields.slice(0, 50) },
    }, session);
    return doc.toObject();
  });
}

export async function publishContent({
  Model, contentType, id, expectedVersion, auth, requestId,
  prepareExternalMedia, validateBeforePublish, buildSnapshot, buildListing,
}) {
  const preCheckDoc = await Model.findOne({ _id: id, deletedAt: null }).lean();
  if (!preCheckDoc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
  assertExpectedVersion(preCheckDoc, expectedVersion);
  if (preCheckDoc.publicationStatus === 'archived') {
    throw new ApiError(409, 'ARCHIVED_CONTENT', 'Restore archived content before publishing it.');
  }

  const op = await PublicationOperation.create({
    contentType,
    contentId: String(preCheckDoc._id),
    targetVersion: expectedVersion ?? preCheckDoc.__v,
    status: 'preparing',
    actor: auth.account._id,
  });

  try {
    // Prepare/promote required external media OUTSIDE MongoDB transactions
    if (prepareExternalMedia) {
      const prepared = await prepareExternalMedia(preCheckDoc);
      const promotedIds = prepared instanceof Map ? [...prepared.keys()] : Array.isArray(prepared) ? prepared : [];
      if (promotedIds.length > 0) {
        await PublicationOperation.updateOne({ _id: op._id }, { $set: { mediaIds: promotedIds } }).catch(() => {});
      }
    }

    const result = await adminTransaction(async (session) => {
      const doc = await Model.findOne({ _id: id, deletedAt: null }).session(session);
      if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
      assertExpectedVersion(doc, expectedVersion);
      if (doc.publicationStatus === 'archived') {
        throw new ApiError(409, 'ARCHIVED_CONTENT', 'Restore archived content before publishing it.');
      }

      if (validateBeforePublish) await validateBeforePublish(doc, session);
      const snapshot = await buildSnapshot(doc, session);
      const revision = await createRevision({
        contentType,
        contentId: doc._id,
        snapshot,
        actorId: auth.account._id,
      }, session);

      doc.publicationStatus = 'published';
      doc.publishedRevision = revision._id;
      doc.publishedAt = new Date();
      doc.publishedBy = auth.account._id;
      doc.archivedAt = null;
      doc.archivedBy = null;
      if (buildListing) doc.publishedListing = buildListing(doc, snapshot);
      doc.updatedBy = auth.account._id;
      await doc.save({ session });

      await recordAudit({
        action: AUDIT_ACTIONS.CONTENT_PUBLISH,
        actor: auth.account._id,
        targetType: 'content',
        targetId: doc._id,
        requestId,
        summary: { contentType, slug: doc.slug, version: revision.version, publicationStatus: 'published' },
      }, session);
      return { document: doc.toObject(), revision: { _id: revision._id, version: revision.version } };
    });

    await PublicationOperation.updateOne({ _id: op._id }, { $set: { status: 'committed' } }).catch(() => {});
    return result;
  } catch (error) {
    await PublicationOperation.updateOne(
      { _id: op._id },
      { $set: { status: 'failed', errorCode: error instanceof ApiError ? error.code : 'PUBLISH_FAILED' } },
    ).catch(() => {});
    throw error;
  }
}

export async function unpublishContent({ Model, contentType, id, expectedVersion, auth, requestId }) {
  return adminTransaction(async (session) => {
    const doc = await Model.findOne({ _id: id, deletedAt: null }).session(session);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
    assertExpectedVersion(doc, expectedVersion);
    if (doc.publicationStatus !== 'published') {
      throw new ApiError(409, 'INVALID_STATE', 'Only published content can be unpublished.');
    }

    doc.publicationStatus = 'draft';
    doc.updatedBy = auth.account._id;
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_UNPUBLISH,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, publicationStatus: 'draft' },
    }, session);
    return doc.toObject();
  });
}

export async function archiveContent({ Model, contentType, id, expectedVersion, auth, requestId, checkReferences = true }) {
  return adminTransaction(async (session) => {
    const doc = await Model.findOne({ _id: id, deletedAt: null }).session(session);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
    assertExpectedVersion(doc, expectedVersion);
    if (doc.publicationStatus === 'archived') {
      throw new ApiError(409, 'INVALID_STATE', 'This record is already archived.');
    }
    if (checkReferences) {
      await assertNoBlockingReferences(contentType, doc._id, session);
    }

    doc.publicationStatus = 'archived';
    doc.archivedAt = new Date();
    doc.archivedBy = auth.account._id;
    doc.updatedBy = auth.account._id;
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_ARCHIVE,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, publicationStatus: 'archived' },
    }, session);
    return doc.toObject();
  });
}

export async function restoreContent({ Model, contentType, id, expectedVersion, auth, requestId }) {
  return adminTransaction(async (session) => {
    const doc = await Model.findOne({ _id: id }).session(session);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
    assertExpectedVersion(doc, expectedVersion);
    if (doc.publicationStatus !== 'archived' && !doc.deletedAt) {
      throw new ApiError(409, 'INVALID_STATE', 'Only archived or soft-deleted content can be restored.');
    }

    doc.publicationStatus = 'draft';
    doc.archivedAt = null;
    doc.archivedBy = null;
    doc.deletedAt = null;
    doc.deletedBy = null;
    doc.updatedBy = auth.account._id;
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_RESTORE,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, publicationStatus: 'draft' },
    }, session);
    return doc.toObject();
  });
}

export async function softDeleteContent({ Model, contentType, id, expectedVersion, auth, requestId, checkReferences = true }) {
  return adminTransaction(async (session) => {
    const doc = await Model.findOne({ _id: id, deletedAt: null }).session(session);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
    assertExpectedVersion(doc, expectedVersion);
    if (doc.publicationStatus === 'published') {
      throw new ApiError(409, 'PUBLISHED_CONTENT', 'Unpublish or archive published content before deleting it.');
    }
    if (checkReferences) {
      await assertNoBlockingReferences(contentType, doc._id, session);
    }

    doc.deletedAt = new Date();
    doc.deletedBy = auth.account._id;
    doc.publicationStatus = 'archived';
    doc.archivedAt ??= new Date();
    doc.archivedBy ??= auth.account._id;
    doc.updatedBy = auth.account._id;
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_DELETE,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, publicationStatus: 'archived' },
    }, session);
    return { deleted: true, id: doc._id };
  });
}

export async function rollbackContent({ Model, contentType, id, revisionId, expectedVersion, auth, requestId, validateSnapshotRefs, applySnapshot }) {
  const revision = await getRevision(contentType, id, revisionId);
  return adminTransaction(async (session) => {
    const doc = await Model.findOne({ _id: id, deletedAt: null }).session(session);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'The requested record was not found.');
    assertExpectedVersion(doc, expectedVersion);
    if (doc.publicationStatus === 'archived') {
      throw new ApiError(409, 'ARCHIVED_CONTENT', 'Restore archived content before rolling back.');
    }

    if (validateSnapshotRefs) await validateSnapshotRefs(revision.snapshot, session);
    applySnapshot(doc, revision.snapshot);
    doc.updatedBy = auth.account._id;
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.CONTENT_ROLLBACK,
      actor: auth.account._id,
      targetType: 'content',
      targetId: doc._id,
      requestId,
      summary: { contentType, slug: doc.slug, fromVersion: revision.version },
    }, session);
    return { document: doc.toObject(), restoredFromVersion: revision.version };
  });
}
