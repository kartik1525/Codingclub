import { getEventPresentation } from '../eventPresentation.js';

export function normalizeMedia(input) {
  if (!input) return null;
  if (typeof input === 'string') {
    return { src: input, alt: '', width: null, height: null, caption: null, variants: null };
  }
  const src = input.src || input.url || null;
  if (!src) return null;
  return {
    id: input.id ?? null,
    src,
    alt: input.alt ?? '',
    width: input.width ?? null,
    height: input.height ?? null,
    caption: input.caption ?? null,
    variants: input.variants ?? null,
  };
}

function formatDateBadge(startsOn) {
  if (!startsOn) return 'Date to be confirmed';
  const parsed = new Date(`${startsOn}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return startsOn;
  return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).toUpperCase();
}

export function normalizeApiEvent(apiEvent) {
  if (!apiEvent) return null;
  const startsOn = apiEvent.schedule?.startsOn ?? null;
  const temporalState = apiEvent.temporalState ?? 'unconfirmed';
  const outcome = apiEvent.outcome ?? 'unconfirmed';
  const reg = apiEvent.registration ?? {};

  // Do not classify elapsed events as completed without a confirmed outcome
  let status = 'unconfirmed';
  let label = 'Status unconfirmed';
  if (outcome === 'completed') {
    status = 'completed';
    label = 'Archive';
  } else if (outcome === 'cancelled') {
    status = 'cancelled';
    label = 'Cancelled';
  } else if (outcome === 'postponed') {
    status = 'postponed';
    label = 'Postponed';
  } else if (temporalState === 'upcoming' || temporalState === 'ongoing') {
    status = 'upcoming';
    label = temporalState === 'ongoing' ? 'Ongoing' : 'Upcoming';
  }

  return {
    id: apiEvent.legacyIds?.[0] || apiEvent.slug || apiEvent.id,
    slug: apiEvent.slug,
    title: apiEvent.title,
    tagline: apiEvent.summary,
    description: apiEvent.description ?? '',
    category: apiEvent.category,
    date: startsOn,
    dateConfirmed: apiEvent.schedule?.verification === 'confirmed',
    formattedDate: formatDateBadge(startsOn),
    time: null,
    location: apiEvent.venue ?? null,
    eventWebsiteUrl: apiEvent.eventWebsiteUrl ?? null,
    status,
    temporalState,
    outcome,
    label,
    registrationMode: reg.mode || (reg.isOpen && reg.externalUrl ? 'external' : 'none'),
    registrationOpen: Boolean(reg.isOpen),
    registrationFormat: reg.format || 'individual',
    minTeamSize: reg.minTeamSize ?? 2,
    maxTeamSize: reg.maxTeamSize ?? 4,
    waitlistEnabled: Boolean(reg.waitlistEnabled),
    approvalMode: reg.approvalMode || 'automatic',
    registrationUrl: reg.mode === 'external' && reg.isOpen ? reg.externalUrl : null,
    maxAttendees: reg.maxAttendees ?? null,
    registrationNotice: reg.mode === 'internal'
      ? (reg.isOpen ? (reg.notice || null) : (reg.notice || 'Internal registration is currently unavailable.'))
      : (!reg.isOpen && reg.notice ? reg.notice : (temporalState === 'elapsed' && !reg.isOpen ? 'Registration closed' : null)),
    tracks: apiEvent.topics ?? [],
    coverMedia: normalizeMedia(apiEvent.coverMedia),
    posterMedia: normalizeMedia(apiEvent.posterMedia),
    featured: Boolean(apiEvent.featured),
    note: null,
  };
}

export function normalizeStaticEvent(staticEvent, mediaInfo, today) {
  const presentation = getEventPresentation(staticEvent, today);
  return {
    ...staticEvent,
    slug: staticEvent.id,
    eventWebsiteUrl: staticEvent.eventWebsiteUrl ?? null,
    registrationMode: staticEvent.registrationUrl ? 'external' : 'none',
    status: presentation.status,
    temporalState: presentation.status,
    outcome: staticEvent.status === 'completed' ? 'completed' : 'unconfirmed',
    label: presentation.label,
    dateText: presentation.dateText,
    registrationHref: presentation.registrationHref,
    registrationNotice: presentation.registrationNotice,
    coverMedia: normalizeMedia(mediaInfo?.cover),
    gallery: mediaInfo?.gallery ?? [],
    galleryAlt: mediaInfo?.galleryAlt ?? [],
    previews: (mediaInfo?.previews ?? []).map(normalizeMedia).filter(Boolean),
  };
}

export function normalizeApiGallery(apiGallery) {
  if (!apiGallery) return null;
  const items = (apiGallery.items ?? [])
    .map(item => {
      const m = normalizeMedia(item.media);
      if (!m) return null;
      return { ...m, alt: item.alt ?? m.alt, caption: item.caption ?? m.caption };
    })
    .filter(Boolean);

  return {
    id: apiGallery.slug || apiGallery.id,
    slug: apiGallery.slug,
    title: apiGallery.title,
    description: apiGallery.description ?? '',
    eventId: apiGallery.eventId ?? null,
    coverMedia: normalizeMedia(apiGallery.coverMedia) ?? items[0] ?? null,
    items,
    gallery: items.map(i => i.src),
    galleryAlt: items.map(i => i.alt),
  };
}

export function normalizeApiProject(apiProject) {
  if (!apiProject) return null;
  return {
    id: apiProject.slug || apiProject.id,
    slug: apiProject.slug,
    title: apiProject.title,
    tagline: apiProject.summary,
    description: apiProject.description ?? '',
    context: apiProject.context ?? null,
    category: apiProject.category,
    categoryId: apiProject.category,
    year: apiProject.year ? String(apiProject.year) : '',
    status: apiProject.developmentStatus,
    techTags: apiProject.technologyStack ?? [],
    contributors: (apiProject.contributors ?? []).map(c => c.name),
    image: apiProject.coverMedia?.url ?? null,
    coverMedia: normalizeMedia(apiProject.coverMedia),
    verifiedRepoUrl: apiProject.repositoryUrl ?? null,
    verifiedDemoUrl: apiProject.demonstrationUrl ?? null,
    featured: Boolean(apiProject.featured),
  };
}

export function normalizeApiTeamMember(apiMember) {
  if (!apiMember) return null;
  const portrait = normalizeMedia(apiMember.portrait);
  return {
    id: apiMember.slug || apiMember.memberId,
    slug: apiMember.slug,
    name: apiMember.name,
    initials: apiMember.initials ?? null,
    designation: apiMember.designation,
    primaryRole: apiMember.designation,
    shortDescription: apiMember.biography ?? '',
    image: portrait?.src ?? null,
    coverMedia: portrait,
    imagePosition: null,
    branch: apiMember.academicProgram ?? null,
    teamGroup: apiMember.teamGroup ?? 'other',
    responsibilities: apiMember.responsibilities ?? [],
    technicalInterests: apiMember.technicalInterests ?? [],
    featured: Boolean(apiMember.featured),
  };
}

export function normalizeApiTechnicalArea(apiArea) {
  if (!apiArea) return null;
  return {
    id: apiArea.slug || apiArea.id,
    slug: apiArea.slug,
    title: apiArea.name,
    shortTitle: apiArea.shortName || apiArea.name,
    tagline: apiArea.summary,
    overview: apiArea.overview ?? '',
    icon: apiArea.icon,
    topics: apiArea.topics ?? [],
    technologies: apiArea.tools ?? [],
    detailedActivities: apiArea.learningActivities ?? [],
    contributionOpportunities: apiArea.contributionOpportunities ?? [],
  };
}

export function normalizeApiSettings(apiSettings) {
  if (!apiSettings) return null;
  const instagram = apiSettings.socialLinks?.find(s => /instagram/i.test(s.platform))?.url ?? null;
  const github = apiSettings.socialLinks?.find(s => /github/i.test(s.platform))?.url ?? null;
  return {
    name: apiSettings.clubName,
    institution: apiSettings.institutionalAffiliation,
    missionStatement: apiSettings.description,
    tagline: apiSettings.tagline ?? '',
    estYear: apiSettings.establishmentYear ? String(apiSettings.establishmentYear) : '2025',
    fullCampusLocation: apiSettings.footer?.location ?? '',
    logo: apiSettings.clubLogo?.url ?? '/bbs-logo.jpg',
    collegeLogo: apiSettings.institutionLogo?.url ?? '/bbs-college-logo.png',
    websiteRepository: github,
    socials: {
      email: apiSettings.officialEmail,
      whatsapp: apiSettings.whatsappUrl ?? null,
      instagram,
    },
    membership: apiSettings.membership ?? { applicationsAvailable: false, availabilityNotice: null },
    footer: apiSettings.footer ?? null,
    privacyCharter: apiSettings.privacyCharter ?? null,
    codeOfConduct: apiSettings.codeOfConduct ?? null,
  };
}
