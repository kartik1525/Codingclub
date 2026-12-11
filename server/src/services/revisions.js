import { ContentRevision } from '../models/content-revision.js';
import { ApiError } from '../utils/api-response.js';

export async function createRevision({ contentType, contentId, snapshot, actorId }, session) {
  const idStr = String(contentId);
  const latest = await ContentRevision.findOne({ contentType, contentId: idStr })
    .sort({ version: -1 })
    .select('version')
    .session(session)
    .lean();
  const nextVersion = (latest?.version ?? 0) + 1;
  const plainSnapshot = JSON.parse(JSON.stringify(snapshot));

  const revision = new ContentRevision({
    contentType,
    contentId: idStr,
    version: nextVersion,
    schemaVersion: 1,
    snapshot: plainSnapshot,
    createdBy: actorId,
  });
  await revision.save({ session });
  return revision;
}

export async function listRevisions(contentType, contentId, { page = 1, limit = 20 } = {}) {
  const filter = { contentType, contentId: String(contentId) };
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    ContentRevision.find(filter)
      .sort({ version: -1 })
      .skip(skip)
      .limit(limit)
      .select('_id contentType contentId version schemaVersion createdAt')
      .lean(),
    ContentRevision.countDocuments(filter),
  ]);
  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getRevision(contentType, contentId, revisionId) {
  const revision = await ContentRevision.findOne({
    _id: revisionId,
    contentType,
    contentId: String(contentId),
  }).lean();
  if (!revision) {
    throw new ApiError(404, 'REVISION_NOT_FOUND', 'The requested content revision was not found.');
  }
  return revision;
}
