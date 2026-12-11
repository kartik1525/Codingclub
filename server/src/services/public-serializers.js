import { Media } from '../models/media.js';
import { getEventTemporalState } from './event-schedule.js';

export async function resolvePublicMediaMap(ids) {
  const uniqueIds = [...new Set(ids.filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return new Map();

  const docs = await Media.find({
    _id: { $in: uniqueIds },
    verificationStatus: 'verified',
    storageLifecycle: 'active',
    accessMode: 'public',
    deletedAt: null,
  })
    .select('_id url alt caption width height mimeType')
    .lean();

  return new Map(
    docs.map(doc => [
      String(doc._id),
      {
        id: String(doc._id),
        url: doc.url ?? null,
        alt: doc.alt ?? '',
        caption: doc.caption ?? null,
        width: doc.width ?? null,
        height: doc.height ?? null,
        mimeType: doc.mimeType,
      },
    ]),
  );
}

export function serializePublicSeo(seo, mediaMap) {
  if (!seo) return null;
  return {
    title: seo.title ?? null,
    description: seo.description ?? null,
    socialImage: seo.socialImage ? (mediaMap.get(String(seo.socialImage)) ?? null) : null,
    noIndex: Boolean(seo.noIndex),
  };
}

export function serializePublicEvent(doc, mediaMap, now = new Date()) {
  const snap = doc.publishedRevision?.snapshot;
  if (!snap) return null;
  const temporalState = getEventTemporalState(snap.schedule, now);
  const reg = snap.registration ?? {};
  const mode = reg.mode || (reg.enabled && reg.externalUrl ? 'external' : 'none');
  const opensAt = reg.opensAt ? new Date(reg.opensAt) : null;
  const closesAt = reg.closesAt ? new Date(reg.closesAt) : null;
  const withinWindow = (!opensAt || now >= opensAt) && (!closesAt || now <= closesAt);
  const effectiveExternalUrl = reg.externalUrl || snap.eventWebsiteUrl || null;
  const isRegistrationOpen = Boolean(
    mode !== 'none' &&
    reg.enabled &&
    (mode === 'internal' || effectiveExternalUrl) &&
    snap.outcome !== 'cancelled' &&
    (temporalState === 'upcoming' || temporalState === 'ongoing') &&
    withinWindow,
  );

  return {
    id: String(doc._id),
    slug: snap.slug,
    legacyIds: snap.legacyIds ?? [],
    title: snap.title,
    summary: snap.summary,
    description: snap.description ?? null,
    category: snap.category,
    schedule: snap.schedule,
    temporalState,
    venue: snap.venue ?? null,
    eventWebsiteUrl: snap.eventWebsiteUrl ?? null,
    topics: snap.topics ?? [],
    organizers: snap.organizers ?? null,
    coverMedia: snap.coverMedia ? (mediaMap.get(String(snap.coverMedia)) ?? null) : null,
    posterMedia: snap.posterMedia ? (mediaMap.get(String(snap.posterMedia)) ?? null) : null,
    registration: {
      mode,
      isOpen: isRegistrationOpen,
      externalUrl: mode === 'external' && isRegistrationOpen ? effectiveExternalUrl : null,
      opensAt: reg.opensAt ?? null,
      closesAt: reg.closesAt ?? null,
      format: reg.format ?? 'individual',
      minTeamSize: reg.minTeamSize ?? 2,
      maxTeamSize: reg.maxTeamSize ?? 4,
      maxAttendees: mode === 'internal' ? (reg.maxAttendees ?? null) : null,
      maxTeams: mode === 'internal' ? (reg.maxTeams ?? null) : null,
      approvalMode: mode === 'internal' ? (reg.approvalMode ?? 'automatic') : null,
      waitlistEnabled: mode === 'internal' ? Boolean(reg.waitlistEnabled) : false,
      eligibility: reg.eligibility ?? null,
      instructions: reg.instructions ?? null,
      notice: reg.notice ?? null,
    },
    outcome: snap.outcome,
    featured: Boolean(snap.featured),
    displayOrder: snap.displayOrder ?? 0,
    seo: serializePublicSeo(snap.seo, mediaMap),
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicGallery(doc, mediaMap) {
  const snap = doc.publishedRevision?.snapshot;
  if (!snap || snap.attributionStatus !== 'verified') return null;

  const items = (snap.items ?? [])
    .map(item => {
      const media = mediaMap.get(String(item.media));
      if (!media) return null;
      return {
        media,
        caption: item.caption ?? media.caption ?? null,
        alt: item.altOverride ?? media.alt ?? '',
      };
    })
    .filter(Boolean);

  return {
    id: String(doc._id),
    slug: snap.slug,
    title: snap.title,
    description: snap.description ?? null,
    eventId: snap.event ?? null,
    coverMedia: snap.coverMedia ? (mediaMap.get(String(snap.coverMedia)) ?? null) : null,
    items,
    featured: Boolean(snap.featured),
    displayOrder: snap.displayOrder ?? 0,
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicProject(doc, mediaMap) {
  const snap = doc.publishedRevision?.snapshot;
  if (!snap) return null;
  const verifiedUrl = (link) => (link?.verificationStatus === 'verified' && link.url ? link.url : null);

  return {
    id: String(doc._id),
    slug: snap.slug,
    title: snap.title,
    summary: snap.summary,
    description: snap.description ?? null,
    context: snap.context ?? null,
    category: snap.category,
    year: snap.year ?? null,
    technologyStack: snap.technologyStack ?? [],
    contributors: (snap.contributors ?? []).map(c => ({ name: c.name, memberId: c.member ?? null })),
    coverMedia: snap.coverMedia ? (mediaMap.get(String(snap.coverMedia)) ?? null) : null,
    additionalMedia: (snap.additionalMedia ?? []).map(id => mediaMap.get(String(id))).filter(Boolean),
    repositoryUrl: verifiedUrl(snap.repository),
    demonstrationUrl: verifiedUrl(snap.demonstration),
    developmentStatus: snap.developmentStatus,
    featured: Boolean(snap.featured),
    displayOrder: snap.displayOrder ?? 0,
    seo: serializePublicSeo(snap.seo, mediaMap),
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicTechnicalArea(doc) {
  const snap = doc.publishedRevision?.snapshot;
  if (!snap) return null;
  return {
    id: String(doc._id),
    slug: snap.slug,
    name: snap.name,
    shortName: snap.shortName ?? null,
    summary: snap.summary,
    overview: snap.overview ?? null,
    icon: snap.icon,
    topics: snap.topics ?? [],
    tools: snap.tools ?? [],
    learningActivities: snap.learningActivities ?? [],
    contributionOpportunities: snap.contributionOpportunities ?? [],
    displayOrder: snap.displayOrder ?? 0,
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicPage(doc, mediaMap) {
  const snap = doc?.publishedRevision?.snapshot;
  if (!snap) return null;
  const sections = (snap.sections ?? [])
    .filter(section => section.visible !== false)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map(section => ({
      key: section.key,
      type: section.type,
      heading: section.heading ?? null,
      description: section.description ?? null,
      paragraphs: section.paragraphs ?? [],
      media: (section.media ?? []).map(id => mediaMap.get(String(id))).filter(Boolean),
      items: (section.items ?? []).map(item => ({
        label: item.label,
        value: item.value ?? null,
        description: item.description ?? null,
        media: item.media ? (mediaMap.get(String(item.media)) ?? null) : null,
        cta: item.cta ?? null,
      })),
      ctas: section.ctas ?? [],
      displayOrder: section.displayOrder ?? 0,
    }));

  return {
    page: snap.page,
    title: snap.title,
    sections,
    seo: serializePublicSeo(snap.seo, mediaMap),
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicAnnouncement(doc) {
  const snap = doc.publishedRevision?.snapshot;
  if (!snap) return null;
  return {
    id: String(doc._id),
    slug: snap.slug,
    title: snap.title,
    description: snap.description,
    category: snap.category,
    priority: snap.priority,
    cta: snap.cta ?? null,
    startsAt: snap.startsAt ?? null,
    expiresAt: snap.expiresAt ?? null,
    featured: Boolean(snap.featured),
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicAchievement(doc, mediaMap) {
  const snap = doc.publishedRevision?.snapshot;
  if (!snap || snap.verificationStatus !== 'verified') return null;
  return {
    id: String(doc._id),
    slug: snap.slug,
    title: snap.title,
    description: snap.description,
    category: snap.category,
    date: snap.date ?? null,
    participants: (snap.participants ?? []).map(p => ({ name: p.name, memberId: p.member ?? null })),
    eventId: snap.event ?? null,
    projectId: snap.project ?? null,
    media: (snap.media ?? []).map(id => mediaMap.get(String(id))).filter(Boolean),
    displayOrder: snap.displayOrder ?? 0,
    publishedAt: doc.publishedAt,
  };
}

export function serializePublicSettings(doc, mediaMap) {
  const snap = doc?.publishedRevision?.snapshot;
  if (!snap) return null;
  return {
    clubName: snap.clubName,
    institutionalAffiliation: snap.institutionalAffiliation,
    description: snap.description,
    tagline: snap.tagline ?? null,
    establishmentYear: snap.establishmentYear ?? null,
    officialEmail: snap.officialEmail,
    whatsappUrl: snap.whatsappUrl ?? null,
    socialLinks: (snap.socialLinks ?? []).filter(link => link.verifiedAt),
    institutionWebsite: snap.institutionWebsite ?? null,
    clubLogo: snap.clubLogo ? (mediaMap.get(String(snap.clubLogo)) ?? null) : null,
    institutionLogo: snap.institutionLogo ? (mediaMap.get(String(snap.institutionLogo)) ?? null) : null,
    defaultSeo: serializePublicSeo(snap.defaultSeo, mediaMap),
    membership: snap.membership ?? { applicationsAvailable: false, availabilityNotice: null },
    footer: snap.footer ?? { description: null, location: null, links: [] },
    privacyCharter: snap.privacyCharter ?? null,
    codeOfConduct: snap.codeOfConduct ?? null,
    publishedAt: doc.publishedAt,
  };
}
