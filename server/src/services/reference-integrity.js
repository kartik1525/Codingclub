import { Achievement } from '../models/achievement.js';
import { ContentRevision } from '../models/content-revision.js';
import { Event } from '../models/event.js';
import { Gallery } from '../models/gallery.js';
import { Media } from '../models/media.js';
import { PageContent } from '../models/page-content.js';
import { Project } from '../models/project.js';
import { SiteSettings } from '../models/site-settings.js';
import { TeamAppointment, TeamMember } from '../models/team.js';
import { mediaStorageProvider } from './media-storage.js';
import { ApiError } from '../utils/api-response.js';

export async function validateMediaReferences(mediaIds, { requireVerified = false, session = null } = {}) {
  const uniqueIds = [...new Set(mediaIds.filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return new Map();

  const docs = await Media.find({ _id: { $in: uniqueIds }, deletedAt: null, storageLifecycle: 'active' })
    .session(session)
    .lean();

  if (docs.length !== uniqueIds.length) {
    throw new ApiError(400, 'INVALID_MEDIA_REFERENCE', 'One or more referenced media records do not exist, are archived, or have been deleted.');
  }
  if (requireVerified) {
    const unverified = docs.filter(doc => doc.verificationStatus !== 'verified');
    if (unverified.length > 0) {
      throw new ApiError(422, 'UNVERIFIED_MEDIA', 'All referenced media must be verified before publication.');
    }
  }
  return new Map(docs.map(doc => [String(doc._id), doc]));
}

/**
 * Validates media references and coordinates publication with concurrent deletion
 * via MongoDB document write-lock inside the transaction (without external network I/O).
 */
export async function prepareMediaForPublication(mediaIds, { session } = {}) {
  const mediaMap = await validateMediaReferences(mediaIds, { requireVerified: true, session });
  if (mediaMap.size === 0) return [];

  const uniqueIds = [...mediaMap.keys()];
  const touchResult = await Media.updateMany(
    { _id: { $in: uniqueIds }, deletedAt: null, storageLifecycle: 'active' },
    { $set: { updatedAt: new Date() } },
    { session },
  );
  if (touchResult.matchedCount !== uniqueIds.length) {
    throw new ApiError(409, 'CONFLICT', 'A referenced media asset was modified or deleted concurrently.');
  }

  return [...mediaMap.values()].filter(
    doc => doc.storageProvider === 'cloudinary' && doc.accessMode === 'authenticated' && doc.cloudinaryPublicId,
  );
}

/**
 * Validates and promotes verified Cloudinary assets to public delivery BEFORE
 * the publish transaction activates the snapshot (outside any MongoDB transaction).
 */
export async function prepareExternalPublicMedia(mediaIds, { cloudinaryCfg = null } = {}) {
  const mediaMap = await validateMediaReferences(mediaIds, { requireVerified: true });
  const toPromote = [...mediaMap.values()].filter(
    doc => doc.storageProvider === 'cloudinary' && doc.accessMode === 'authenticated' && doc.cloudinaryPublicId,
  );
  if (toPromote.length > 0 && cloudinaryCfg) {
    for (const doc of toPromote) {
      await mediaStorageProvider.makeAssetPublic({ publicId: doc.cloudinaryPublicId, cloudinaryCfg });
      await Media.updateOne(
        { _id: doc._id, accessMode: 'authenticated' },
        { $set: { accessMode: 'public' } },
      );
    }
  }
  return mediaMap;
}

export async function assertDocumentExists(Model, id, label, { allowDeleted = false, allowArchived = false, session = null } = {}) {
  if (!id) return null;
  const query = { _id: id };
  if (!allowDeleted && 'deletedAt' in Model.schema.paths) query.deletedAt = null;
  if (!allowArchived && 'publicationStatus' in Model.schema.paths) query.publicationStatus = { $ne: 'archived' };
  const doc = await Model.findOne(query).session(session).lean();
  if (!doc) {
    throw new ApiError(400, 'INVALID_REFERENCE', `Referenced ${label} was not found or is unavailable.`);
  }
  return doc;
}

export async function findMediaReferences(mediaId, { session = null } = {}) {
  const idStr = String(mediaId);
  const [events, galleries, projects, members, pages, achievements, settings, revisions] = await Promise.all([
    Event.countDocuments({ deletedAt: null, $or: [{ coverMedia: mediaId }, { posterMedia: mediaId }, { 'seo.socialImage': mediaId }] }).session(session),
    Gallery.countDocuments({ deletedAt: null, $or: [{ coverMedia: mediaId }, { 'items.media': mediaId }] }).session(session),
    Project.countDocuments({ deletedAt: null, $or: [{ coverMedia: mediaId }, { additionalMedia: mediaId }, { 'seo.socialImage': mediaId }] }).session(session),
    TeamMember.countDocuments({ deletedAt: null, portrait: mediaId }).session(session),
    PageContent.countDocuments({ deletedAt: null, $or: [{ 'sections.media': mediaId }, { 'sections.items.media': mediaId }, { 'seo.socialImage': mediaId }] }).session(session),
    Achievement.countDocuments({ deletedAt: null, media: mediaId }).session(session),
    SiteSettings.countDocuments({ deletedAt: null, $or: [{ clubLogo: mediaId }, { institutionLogo: mediaId }, { 'defaultSeo.socialImage': mediaId }] }).session(session),
    ContentRevision.countDocuments({
      $or: [
        { 'snapshot.coverMedia': idStr },
        { 'snapshot.posterMedia': idStr },
        { 'snapshot.portrait': idStr },
        { 'snapshot.additionalMedia': idStr },
        { 'snapshot.media': idStr },
        { 'snapshot.items.media': idStr },
        { 'snapshot.seo.socialImage': idStr },
        { 'snapshot.defaultSeo.socialImage': idStr },
        { 'snapshot.clubLogo': idStr },
        { 'snapshot.institutionLogo': idStr },
        { 'snapshot.sections.media': idStr },
        { 'snapshot.sections.items.media': idStr },
      ],
    }).session(session),
  ]);
  const references = { events, galleries, projects, members, pages, achievements, settings, revisions };
  const total = Object.values(references).reduce((sum, count) => sum + count, 0);
  return { total, references };
}

export async function countPublishedMediaReferences(mediaId, { session = null } = {}) {
  const published = { publicationStatus: 'published', deletedAt: null };
  const [events, galleries, projects, members, pages, achievements, settings] = await Promise.all([
    Event.countDocuments({ ...published, $or: [{ coverMedia: mediaId }, { posterMedia: mediaId }, { 'seo.socialImage': mediaId }] }).session(session),
    Gallery.countDocuments({ ...published, $or: [{ coverMedia: mediaId }, { 'items.media': mediaId }] }).session(session),
    Project.countDocuments({ ...published, $or: [{ coverMedia: mediaId }, { additionalMedia: mediaId }, { 'seo.socialImage': mediaId }] }).session(session),
    TeamMember.countDocuments({ ...published, portrait: mediaId }).session(session),
    PageContent.countDocuments({ ...published, $or: [{ 'sections.media': mediaId }, { 'sections.items.media': mediaId }, { 'seo.socialImage': mediaId }] }).session(session),
    Achievement.countDocuments({ ...published, media: mediaId }).session(session),
    SiteSettings.countDocuments({ ...published, $or: [{ clubLogo: mediaId }, { institutionLogo: mediaId }, { 'defaultSeo.socialImage': mediaId }] }).session(session),
  ]);
  return events + galleries + projects + members + pages + achievements + settings;
}

export async function assertNoBlockingReferences(resourceType, resourceId, session = null) {
  const blockers = [];

  if (resourceType === 'event') {
    const [galleryCount, achievementCount] = await Promise.all([
      Gallery.countDocuments({ deletedAt: null, event: resourceId }).session(session),
      Achievement.countDocuments({ deletedAt: null, event: resourceId }).session(session),
    ]);
    if (galleryCount > 0) blockers.push({ resource: 'galleries', count: galleryCount });
    if (achievementCount > 0) blockers.push({ resource: 'achievements', count: achievementCount });
  } else if (resourceType === 'project') {
    const achievementCount = await Achievement.countDocuments({ deletedAt: null, project: resourceId }).session(session);
    if (achievementCount > 0) blockers.push({ resource: 'achievements', count: achievementCount });
  } else if (resourceType === 'teamMember') {
    const [appointmentCount, projectCount, achievementCount] = await Promise.all([
      TeamAppointment.countDocuments({ member: resourceId }).session(session),
      Project.countDocuments({ deletedAt: null, 'contributors.member': resourceId }).session(session),
      Achievement.countDocuments({ deletedAt: null, 'participants.member': resourceId }).session(session),
    ]);
    if (appointmentCount > 0) blockers.push({ resource: 'teamAppointments', count: appointmentCount });
    if (projectCount > 0) blockers.push({ resource: 'projects', count: projectCount });
    if (achievementCount > 0) blockers.push({ resource: 'achievements', count: achievementCount });
  } else if (resourceType === 'academicSession') {
    const appointmentCount = await TeamAppointment.countDocuments({ academicSession: resourceId }).session(session);
    if (appointmentCount > 0) blockers.push({ resource: 'teamAppointments', count: appointmentCount });
  }

  if (blockers.length > 0) {
    const summary = blockers.map(b => `${b.count} ${b.resource}`).join(', ');
    throw new ApiError(409, 'RESOURCE_IN_USE', `This record is still referenced by ${summary}. Remove or update those references first.`);
  }
}
