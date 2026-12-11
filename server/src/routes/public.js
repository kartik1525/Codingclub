import { Router } from 'express';
import { z } from 'zod';
import { publicRecruitmentRoutes } from './public-recruitment.js';
import { publicEventRegistrationRoutes } from './public-event-registration.js';
import { AcademicSession } from '../models/academic-session.js';
import { Achievement } from '../models/achievement.js';
import { Announcement } from '../models/announcement.js';
import { Event } from '../models/event.js';
import { Gallery } from '../models/gallery.js';
import { PageContent } from '../models/page-content.js';
import { Project } from '../models/project.js';
import { SITE_SETTINGS_ID, SiteSettings } from '../models/site-settings.js';
import { TeamAppointment, TeamMember } from '../models/team.js';
import { TechnicalArea } from '../models/technical-area.js';
import {
  resolvePublicMediaMap, serializePublicAchievement, serializePublicAnnouncement,
  serializePublicEvent, serializePublicGallery, serializePublicPage,
  serializePublicProject, serializePublicSettings, serializePublicTechnicalArea,
} from '../services/public-serializers.js';
import { ApiError, sendPaginated, sendSuccess } from '../utils/api-response.js';
import { paginationQuery, slugSchema } from '../validators/content.js';

const publishedFilter = () => ({
  publicationStatus: 'published',
  deletedAt: null,
  publishedRevision: { $ne: null },
});

function collectPageMediaIds(snap) {
  if (!snap) return [];
  const ids = [snap.seo?.socialImage];
  for (const s of snap.sections ?? []) {
    ids.push(...(s.media ?? []));
    for (const item of s.items ?? []) ids.push(item.media);
  }
  return ids;
}

function collectSettingsMediaIds(snap) {
  if (!snap) return [];
  return [snap.clubLogo, snap.institutionLogo, snap.defaultSeo?.socialImage];
}

function activeAnnouncementFilter(now = new Date()) {
  return {
    ...publishedFilter(),
    $and: [
      { $or: [{ 'publishedListing.startsAt': null }, { 'publishedListing.startsAt': { $lte: now } }] },
      { $or: [{ 'publishedListing.expiresAt': null }, { 'publishedListing.expiresAt': { $gt: now } }] },
    ],
  };
}

export function publicRoutes() {
  const router = Router();
  router.use((req, res, next) => {
    res.setHeader('Cache-Control', req.method === 'GET' ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store');
    next();
  });

  router.get('/home', async (_req, res) => {
    const now = new Date();
    const [
      homePage,
      areas,
      featuredEvents,
      featuredProjects,
      featuredGalleries,
      announcements,
      settingsDoc,
      currentSession,
    ] = await Promise.all([
      PageContent.findOne({ page: 'home', ...publishedFilter() }).populate('publishedRevision', 'snapshot').lean(),
      TechnicalArea.find(publishedFilter()).sort({ 'publishedListing.displayOrder': 1, _id: 1 }).limit(8).populate('publishedRevision', 'snapshot').lean(),
      Event.find(publishedFilter()).sort({ 'publishedListing.featured': -1, 'publishedListing.displayOrder': 1, 'publishedListing.startsOn': -1, _id: -1 }).limit(4).populate('publishedRevision', 'snapshot').lean(),
      Project.find(publishedFilter()).sort({ 'publishedListing.featured': -1, 'publishedListing.displayOrder': 1, _id: 1 }).limit(4).populate('publishedRevision', 'snapshot').lean(),
      Gallery.find({ ...publishedFilter(), 'publishedListing.verificationStatus': 'verified' }).sort({ 'publishedListing.featured': -1, 'publishedListing.displayOrder': 1, _id: 1 }).limit(1).populate('publishedRevision', 'snapshot').lean(),
      Announcement.find(activeAnnouncementFilter(now)).sort({ 'publishedListing.startsAt': -1, publishedAt: -1, _id: -1 }).limit(5).populate('publishedRevision', 'snapshot').lean(),
      SiteSettings.findOne({ _id: SITE_SETTINGS_ID, ...publishedFilter() }).populate('publishedRevision', 'snapshot').lean(),
      AcademicSession.findOne({ isCurrent: true }).select('_id name slug startsOn endsOn').lean(),
    ]);

    let leadership = [];
    if (currentSession) {
      const appointments = await TeamAppointment.find({
        academicSession: currentSession._id,
        isActive: true,
        featured: true,
      })
        .sort({ displayOrder: 1, _id: 1 })
        .limit(8)
        .populate({
          path: 'member',
          match: { ...publishedFilter(), visibility: 'public' },
          populate: { path: 'publishedRevision', select: 'snapshot' },
        })
        .lean();
      leadership = appointments.filter(a => a.member?.publishedRevision?.snapshot);
    }

    const mediaIds = [
      ...collectPageMediaIds(homePage?.publishedRevision?.snapshot),
      ...collectSettingsMediaIds(settingsDoc?.publishedRevision?.snapshot),
      ...featuredEvents.flatMap(e => [e.publishedRevision?.snapshot?.coverMedia, e.publishedRevision?.snapshot?.posterMedia]),
      ...featuredProjects.map(p => p.publishedRevision?.snapshot?.coverMedia),
      ...featuredGalleries.flatMap(g => [
        g.publishedRevision?.snapshot?.coverMedia,
        ...(g.publishedRevision?.snapshot?.items ?? []).slice(0, 6).map(i => i.media),
      ]),
      ...leadership.map(a => a.member.publishedRevision.snapshot.portrait),
    ];
    const mediaMap = await resolvePublicMediaMap(mediaIds);

    return sendSuccess(res, {
      page: serializePublicPage(homePage, mediaMap),
      technicalAreas: areas.map(serializePublicTechnicalArea).filter(Boolean),
      featuredEvents: featuredEvents.map(e => serializePublicEvent(e, mediaMap, now)).filter(Boolean),
      featuredProjects: featuredProjects.map(p => serializePublicProject(p, mediaMap)).filter(Boolean),
      featuredGallery: featuredGalleries[0] ? serializePublicGallery(featuredGalleries[0], mediaMap) : null,
      leadershipPreview: leadership.map(a => {
        const mSnap = a.member.publishedRevision.snapshot;
        return {
          memberId: String(a.member._id),
          slug: mSnap.slug,
          name: mSnap.name,
          initials: mSnap.initials ?? null,
          portrait: mSnap.portrait ? (mediaMap.get(String(mSnap.portrait)) ?? null) : null,
          designation: a.designation,
          teamGroup: a.teamGroup,
          academicProgram: a.academicProgram ?? null,
        };
      }),
      activeSession: currentSession ? { name: currentSession.name, slug: currentSession.slug } : null,
      activeAnnouncements: announcements.map(serializePublicAnnouncement).filter(Boolean),
      settings: serializePublicSettings(settingsDoc, mediaMap),
    });
  });

  router.get('/about', async (_req, res) => {
    const aboutPage = await PageContent.findOne({ page: 'about', ...publishedFilter() })
      .populate('publishedRevision', 'snapshot')
      .lean();
    if (!aboutPage) return sendSuccess(res, null);
    const mediaMap = await resolvePublicMediaMap(collectPageMediaIds(aboutPage.publishedRevision?.snapshot));
    return sendSuccess(res, serializePublicPage(aboutPage, mediaMap));
  });

  router.get('/events', async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(['hackathon', 'workshop', 'community', 'contest', 'other']).optional(),
      featured: z.enum(['true', 'false']).optional(),
    }).parse(req.query);
    const filter = publishedFilter();
    if (q.category) filter['publishedListing.category'] = q.category;
    if (q.featured) filter['publishedListing.featured'] = q.featured === 'true';

    const skip = (q.page - 1) * q.limit;
    const [docs, total] = await Promise.all([
      Event.find(filter)
        .sort({ 'publishedListing.featured': -1, 'publishedListing.displayOrder': 1, 'publishedListing.startsOn': -1, _id: -1 })
        .skip(skip)
        .limit(q.limit)
        .populate('publishedRevision', 'snapshot')
        .lean(),
      Event.countDocuments(filter),
    ]);
    const mediaMap = await resolvePublicMediaMap(
      docs.flatMap(d => [d.publishedRevision?.snapshot?.coverMedia, d.publishedRevision?.snapshot?.posterMedia, d.publishedRevision?.snapshot?.seo?.socialImage]),
    );
    const now = new Date();
    return sendPaginated(res, docs.map(d => serializePublicEvent(d, mediaMap, now)).filter(Boolean), {
      page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit),
    });
  });

  router.get('/events/:slug', async (req, res) => {
    const slug = slugSchema.parse(req.params.slug);
    const doc = await Event.findOne({ slug, ...publishedFilter() }).populate('publishedRevision', 'snapshot').lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');
    const snap = doc.publishedRevision?.snapshot;
    const mediaMap = await resolvePublicMediaMap([snap?.coverMedia, snap?.posterMedia, snap?.seo?.socialImage]);
    return sendSuccess(res, serializePublicEvent(doc, mediaMap));
  });

  router.get('/galleries', async (req, res) => {
    const q = paginationQuery.extend({ featured: z.enum(['true', 'false']).optional() }).parse(req.query);
    const filter = { ...publishedFilter(), 'publishedListing.verificationStatus': 'verified' };
    if (q.featured) filter['publishedListing.featured'] = q.featured === 'true';

    const skip = (q.page - 1) * q.limit;
    const [docs, total] = await Promise.all([
      Gallery.find(filter)
        .sort({ 'publishedListing.displayOrder': 1, publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(q.limit)
        .populate('publishedRevision', 'snapshot')
        .lean(),
      Gallery.countDocuments(filter),
    ]);
    const mediaMap = await resolvePublicMediaMap(
      docs.flatMap(d => [d.publishedRevision?.snapshot?.coverMedia, ...(d.publishedRevision?.snapshot?.items ?? []).map(i => i.media)]),
    );
    return sendPaginated(res, docs.map(d => serializePublicGallery(d, mediaMap)).filter(Boolean), {
      page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit),
    });
  });

  router.get('/galleries/:slug', async (req, res) => {
    const slug = slugSchema.parse(req.params.slug);
    const doc = await Gallery.findOne({ slug, ...publishedFilter(), 'publishedListing.verificationStatus': 'verified' })
      .populate('publishedRevision', 'snapshot')
      .lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Gallery not found.');
    const snap = doc.publishedRevision?.snapshot;
    const mediaMap = await resolvePublicMediaMap([snap?.coverMedia, ...(snap?.items ?? []).map(i => i.media)]);
    const serialized = serializePublicGallery(doc, mediaMap);
    if (!serialized) throw new ApiError(404, 'NOT_FOUND', 'Gallery not found.');
    return sendSuccess(res, serialized);
  });

  router.get('/projects', async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(['web', 'hackathon', 'community', 'other']).optional(),
      featured: z.enum(['true', 'false']).optional(),
    }).parse(req.query);
    const filter = publishedFilter();
    if (q.category) filter['publishedListing.category'] = q.category;
    if (q.featured) filter['publishedListing.featured'] = q.featured === 'true';

    const skip = (q.page - 1) * q.limit;
    const [docs, total] = await Promise.all([
      Project.find(filter)
        .sort({ 'publishedListing.featured': -1, 'publishedListing.displayOrder': 1, _id: 1 })
        .skip(skip)
        .limit(q.limit)
        .populate('publishedRevision', 'snapshot')
        .lean(),
      Project.countDocuments(filter),
    ]);
    const mediaMap = await resolvePublicMediaMap(
      docs.flatMap(d => [d.publishedRevision?.snapshot?.coverMedia, ...(d.publishedRevision?.snapshot?.additionalMedia ?? []), d.publishedRevision?.snapshot?.seo?.socialImage]),
    );
    return sendPaginated(res, docs.map(d => serializePublicProject(d, mediaMap)).filter(Boolean), {
      page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit),
    });
  });

  router.get('/projects/:slug', async (req, res) => {
    const slug = slugSchema.parse(req.params.slug);
    const doc = await Project.findOne({ slug, ...publishedFilter() }).populate('publishedRevision', 'snapshot').lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
    const snap = doc.publishedRevision?.snapshot;
    const mediaMap = await resolvePublicMediaMap([snap?.coverMedia, ...(snap?.additionalMedia ?? []), snap?.seo?.socialImage]);
    return sendSuccess(res, serializePublicProject(doc, mediaMap));
  });

  router.get('/academic-sessions', async (_req, res) => {
    const sessions = await AcademicSession.find({})
      .sort({ isCurrent: -1, startsOn: -1, _id: -1 })
      .select('name slug startsOn endsOn isCurrent description')
      .lean();
    return sendSuccess(res, sessions);
  });

  router.get('/team', async (req, res) => {
    const q = z.object({ session: slugSchema.optional() }).parse(req.query);
    const sessionDoc = q.session
      ? await AcademicSession.findOne({ slug: q.session }).select('name slug startsOn endsOn isCurrent').lean()
      : await AcademicSession.findOne({ isCurrent: true }).select('name slug startsOn endsOn isCurrent').lean();
    if (!sessionDoc) return sendSuccess(res, { session: null, members: [] });

    const appointments = await TeamAppointment.find({ academicSession: sessionDoc._id, isActive: true })
      .sort({ teamGroup: 1, displayOrder: 1, _id: 1 })
      .populate({
        path: 'member',
        match: { ...publishedFilter(), visibility: 'public' },
        populate: { path: 'publishedRevision', select: 'snapshot' },
      })
      .lean();

    const visible = appointments.filter(a => a.member?.publishedRevision?.snapshot);
    const mediaMap = await resolvePublicMediaMap(visible.map(a => a.member.publishedRevision.snapshot.portrait));

    return sendSuccess(res, {
      session: {
        name: sessionDoc.name,
        slug: sessionDoc.slug,
        startsOn: sessionDoc.startsOn ?? null,
        endsOn: sessionDoc.endsOn ?? null,
        isCurrent: Boolean(sessionDoc.isCurrent),
      },
      members: visible.map(a => {
        const mSnap = a.member.publishedRevision.snapshot;
        return {
          memberId: String(a.member._id),
          slug: mSnap.slug,
          name: mSnap.name,
          initials: mSnap.initials ?? null,
          portrait: mSnap.portrait ? (mediaMap.get(String(mSnap.portrait)) ?? null) : null,
          biography: mSnap.biography ?? null,
          technicalInterests: mSnap.technicalInterests ?? [],
          designation: a.designation,
          teamGroup: a.teamGroup,
          academicProgram: a.academicProgram ?? null,
          responsibilities: a.responsibilities?.length ? a.responsibilities : (mSnap.responsibilities ?? []),
          featured: Boolean(a.featured),
          displayOrder: a.displayOrder ?? 0,
        };
      }),
    });
  });

  router.get('/technical-areas', async (_req, res) => {
    const docs = await TechnicalArea.find(publishedFilter())
      .sort({ 'publishedListing.displayOrder': 1, _id: 1 })
      .populate('publishedRevision', 'snapshot')
      .lean();
    return sendSuccess(res, docs.map(serializePublicTechnicalArea).filter(Boolean));
  });

  router.get('/technical-areas/:slug', async (req, res) => {
    const slug = slugSchema.parse(req.params.slug);
    const doc = await TechnicalArea.findOne({ slug, ...publishedFilter() }).populate('publishedRevision', 'snapshot').lean();
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Technical area not found.');
    return sendSuccess(res, serializePublicTechnicalArea(doc));
  });

  router.get('/announcements', async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(['club', 'event', 'membership', 'opportunity', 'other']).optional(),
    }).parse(req.query);
    const filter = activeAnnouncementFilter();
    if (q.category) filter['publishedListing.category'] = q.category;

    const skip = (q.page - 1) * q.limit;
    const [docs, total] = await Promise.all([
      Announcement.find(filter)
        .sort({ 'publishedListing.featured': -1, 'publishedListing.startsAt': -1, publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(q.limit)
        .populate('publishedRevision', 'snapshot')
        .lean(),
      Announcement.countDocuments(filter),
    ]);
    return sendPaginated(res, docs.map(serializePublicAnnouncement).filter(Boolean), {
      page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit),
    });
  });

  router.get('/achievements', async (req, res) => {
    const q = paginationQuery.extend({
      category: z.enum(['competition', 'project', 'recognition', 'community', 'other']).optional(),
    }).parse(req.query);
    const filter = { ...publishedFilter(), 'publishedListing.verificationStatus': 'verified' };
    if (q.category) filter['publishedListing.category'] = q.category;

    const skip = (q.page - 1) * q.limit;
    const [docs, total] = await Promise.all([
      Achievement.find(filter)
        .sort({ 'publishedListing.displayOrder': 1, publishedAt: -1, _id: -1 })
        .skip(skip)
        .limit(q.limit)
        .populate('publishedRevision', 'snapshot')
        .lean(),
      Achievement.countDocuments(filter),
    ]);
    const mediaMap = await resolvePublicMediaMap(docs.flatMap(d => d.publishedRevision?.snapshot?.media ?? []));
    return sendPaginated(res, docs.map(d => serializePublicAchievement(d, mediaMap)).filter(Boolean), {
      page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit),
    });
  });

  router.get('/settings', async (_req, res) => {
    const doc = await SiteSettings.findOne({ _id: SITE_SETTINGS_ID, ...publishedFilter() })
      .populate('publishedRevision', 'snapshot')
      .lean();
    if (!doc) return sendSuccess(res, null);
    const mediaMap = await resolvePublicMediaMap(collectSettingsMediaIds(doc.publishedRevision?.snapshot));
    return sendSuccess(res, serializePublicSettings(doc, mediaMap));
  });

  router.use('/', publicRecruitmentRoutes());
  router.use('/', publicEventRegistrationRoutes());

  return router;
}
