import { ABOUT_CTA, ABOUT_PAGE_HEADER, COMMUNITY_GUIDELINES, ORIGIN_ETHOS, STUDENT_OUTCOMES } from '../about.js';
import { AREAS, AREAS_PAGE_HEADER } from '../areas.js';
import { CLUB_INFO } from '../clubInfo.js';
import { getArchiveMedia } from '../eventMedia.js';
import { EVENTS, EVENTS_PAGE_HEADER } from '../events.js';
import { HERO_CONTENT, TERMINAL_CONFIG } from '../home.js';
import { CONTRIBUTION_AREAS, JOIN_PAGE_HEADER, JOIN_WAYS, ORGANIZING_SECTION } from '../join.js';
import { FOOTER_NAV } from '../navigation.js';
import { PILLARS } from '../pillars.js';
import { PROJECT_CATEGORIES, PROJECTS } from '../projects.js';
import { STATS } from '../stats.js';
import { TEAM_MEMBERS } from '../team.js';
import { normalizeMedia, normalizeStaticEvent } from '../adapters/normalize.js';

export function getHomeSync({ today } = {}) {
  const workshop = EVENTS.find(event => event.id === 'github-workshop');
  const workshopMedia = workshop ? getArchiveMedia(workshop) : null;
  const events = EVENTS.map(event => normalizeStaticEvent(event, getArchiveMedia(event), today));
  return {
    source: 'static',
    hero: {
      institution: CLUB_INFO.institution,
      campusLocation: CLUB_INFO.fullCampusLocation,
      image: normalizeMedia(ABOUT_PAGE_HEADER.image),
    },
    campusPhoto: normalizeMedia(HERO_CONTENT.campusPhoto),
    stats: STATS,
    pillars: PILLARS,
    technicalAreas: AREAS,
    events,
    featuredGallery: workshop && workshopMedia
      ? {
          id: workshop.id,
          title: workshop.title,
          category: workshop.category,
          formattedDate: workshop.formattedDate,
          previews: workshopMedia.previews.map(normalizeMedia),
          gallery: workshopMedia.previews.map(p => p.src),
          galleryAlt: workshopMedia.previews.map(p => p.alt),
        }
      : null,
    projects: PROJECTS,
    leadership: TEAM_MEMBERS.slice(0, 4),
    terminal: TERMINAL_CONFIG,
    announcements: [],
    settings: CLUB_INFO,
  };
}

export function getAboutSync() {
  return {
    source: 'static',
    header: ABOUT_PAGE_HEADER,
    origin: ORIGIN_ETHOS,
    pillars: PILLARS,
    outcomes: STUDENT_OUTCOMES,
    guidelines: COMMUNITY_GUIDELINES,
    cta: ABOUT_CTA,
    stats: STATS,
    campusPhoto: normalizeMedia(HERO_CONTENT.campusPhoto),
    clubInfo: CLUB_INFO,
  };
}

export function getEventsSync({ today } = {}) {
  return {
    source: 'static',
    header: EVENTS_PAGE_HEADER,
    items: EVENTS.map(event => normalizeStaticEvent(event, getArchiveMedia(event), today)),
    pagination: { page: 1, limit: EVENTS.length, total: EVENTS.length, totalPages: 1 },
  };
}

export function getProjectsSync() {
  return {
    source: 'static',
    categories: PROJECT_CATEGORIES,
    items: PROJECTS,
    pagination: { page: 1, limit: PROJECTS.length, total: PROJECTS.length, totalPages: 1 },
  };
}

export function getTeamSync() {
  return {
    source: 'static',
    session: { name: CLUB_INFO.academicYear, slug: CLUB_INFO.academicYear, isCurrent: true },
    members: TEAM_MEMBERS,
  };
}

export function getTechnicalAreasSync() {
  return {
    source: 'static',
    header: AREAS_PAGE_HEADER,
    items: AREAS,
  };
}

export function getSettingsSync() {
  return {
    source: 'static',
    clubInfo: CLUB_INFO,
    footerNav: FOOTER_NAV,
    join: {
      header: JOIN_PAGE_HEADER,
      ways: JOIN_WAYS,
      organizing: ORGANIZING_SECTION,
      contributionAreas: CONTRIBUTION_AREAS,
    },
    membership: { applicationsAvailable: false, availabilityNotice: 'Online applications are currently unavailable.' },
  };
}

export const staticProvider = {
  async getHome(options) {
    return getHomeSync(options);
  },

  async getAbout() {
    return getAboutSync();
  },

  async getEvents(options) {
    return getEventsSync(options);
  },

  async getEventBySlug(slug, { today } = {}) {
    const found = EVENTS.find(event => event.id === slug);
    if (!found) return null;
    return normalizeStaticEvent(found, getArchiveMedia(found), today);
  },

  async getGalleries() {
    const items = EVENTS
      .map(event => {
        const media = getArchiveMedia(event);
        if (!media) return null;
        return {
          id: event.id,
          slug: event.id,
          title: event.title,
          description: event.tagline,
          eventId: event.id,
          coverMedia: normalizeMedia(media.cover),
          items: media.previews?.map(normalizeMedia) ?? [],
          gallery: media.gallery,
          galleryAlt: media.galleryAlt,
        };
      })
      .filter(Boolean);
    return { source: 'static', items, pagination: { page: 1, limit: items.length, total: items.length, totalPages: 1 } };
  },

  async getGalleryBySlug(slug) {
    const { items } = await staticProvider.getGalleries();
    return items.find(g => g.slug === slug) ?? null;
  },

  async getProjects() {
    return {
      source: 'static',
      categories: PROJECT_CATEGORIES,
      items: PROJECTS,
      pagination: { page: 1, limit: PROJECTS.length, total: PROJECTS.length, totalPages: 1 },
    };
  },

  async getProjectBySlug(slug) {
    return PROJECTS.find(p => p.id === slug) ?? null;
  },

  async getTeam() {
    return {
      source: 'static',
      session: { name: CLUB_INFO.academicYear, slug: CLUB_INFO.academicYear, isCurrent: true },
      members: TEAM_MEMBERS,
    };
  },

  async getAcademicSessions() {
    return [{ name: CLUB_INFO.academicYear, slug: CLUB_INFO.academicYear, isCurrent: true }];
  },

  async getTechnicalAreas() {
    return {
      source: 'static',
      header: AREAS_PAGE_HEADER,
      items: AREAS,
    };
  },

  async getTechnicalAreaBySlug(slug) {
    return AREAS.find(a => a.id === slug) ?? null;
  },

  async getAnnouncements() {
    return { source: 'static', items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
  },

  async getAchievements() {
    return { source: 'static', items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
  },

  async getSettings() {
    return {
      source: 'static',
      clubInfo: CLUB_INFO,
      footerNav: FOOTER_NAV,
      join: {
        header: JOIN_PAGE_HEADER,
        ways: JOIN_WAYS,
        organizing: ORGANIZING_SECTION,
        contributionAreas: CONTRIBUTION_AREAS,
      },
      membership: { applicationsAvailable: false, availabilityNotice: 'Online applications are currently unavailable.' },
    };
  },
};
