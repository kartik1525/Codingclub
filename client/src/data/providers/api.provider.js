import { publicApi } from '../../api/public-api.js';
import {
  normalizeApiEvent,
  normalizeApiGallery,
  normalizeApiProject,
  normalizeApiSettings,
  normalizeApiTeamMember,
  normalizeApiTechnicalArea,
} from '../adapters/normalize.js';

export const apiProvider = {
  async getHome({ signal } = {}) {
    const { data } = await publicApi.getHome({ signal });
    const settings = normalizeApiSettings(data.settings);
    const featuredGallery = normalizeApiGallery(data.featuredGallery);

    return {
      source: 'api',
      page: data.page ?? null,
      technicalAreas: (data.technicalAreas ?? []).map(normalizeApiTechnicalArea).filter(Boolean),
      events: (data.featuredEvents ?? []).map(normalizeApiEvent).filter(Boolean),
      projects: (data.featuredProjects ?? []).map(normalizeApiProject).filter(Boolean),
      featuredGallery: featuredGallery
        ? { ...featuredGallery, previews: featuredGallery.items }
        : null,
      leadership: (data.leadershipPreview ?? []).map(normalizeApiTeamMember).filter(Boolean),
      activeSession: data.activeSession ?? null,
      announcements: data.activeAnnouncements ?? [],
      settings,
    };
  },

  async getAbout({ signal } = {}) {
    const { data } = await publicApi.getAbout({ signal });
    return { source: 'api', page: data ?? null };
  },

  async getEvents({ category, featured, page, limit, signal } = {}) {
    const { data, pagination } = await publicApi.getEvents({ category, featured, page, limit }, { signal });
    return {
      source: 'api',
      items: (data ?? []).map(normalizeApiEvent).filter(Boolean),
      pagination,
    };
  },

  async getEventBySlug(slug, { signal } = {}) {
    const { data } = await publicApi.getEventBySlug(slug, { signal });
    return normalizeApiEvent(data);
  },

  async getGalleries({ featured, page, limit, signal } = {}) {
    const { data, pagination } = await publicApi.getGalleries({ featured, page, limit }, { signal });
    return {
      source: 'api',
      items: (data ?? []).map(normalizeApiGallery).filter(Boolean),
      pagination,
    };
  },

  async getGalleryBySlug(slug, { signal } = {}) {
    const { data } = await publicApi.getGalleryBySlug(slug, { signal });
    return normalizeApiGallery(data);
  },

  async getProjects({ category, featured, page, limit, signal } = {}) {
    const { data, pagination } = await publicApi.getProjects({ category, featured, page, limit }, { signal });
    return {
      source: 'api',
      items: (data ?? []).map(normalizeApiProject).filter(Boolean),
      pagination,
    };
  },

  async getProjectBySlug(slug, { signal } = {}) {
    const { data } = await publicApi.getProjectBySlug(slug, { signal });
    return normalizeApiProject(data);
  },

  async getTeam({ session, signal } = {}) {
    const { data } = await publicApi.getTeam(session ? { session } : undefined, { signal });
    return {
      source: 'api',
      session: data?.session ?? null,
      members: (data?.members ?? []).map(normalizeApiTeamMember).filter(Boolean),
    };
  },

  async getAcademicSessions({ signal } = {}) {
    const { data } = await publicApi.getAcademicSessions({ signal });
    return data ?? [];
  },

  async getTechnicalAreas({ signal } = {}) {
    const { data } = await publicApi.getTechnicalAreas({ signal });
    return {
      source: 'api',
      items: (data ?? []).map(normalizeApiTechnicalArea).filter(Boolean),
    };
  },

  async getTechnicalAreaBySlug(slug, { signal } = {}) {
    const { data } = await publicApi.getTechnicalAreaBySlug(slug, { signal });
    return normalizeApiTechnicalArea(data);
  },

  async getAnnouncements({ category, page, limit, signal } = {}) {
    const { data, pagination } = await publicApi.getAnnouncements({ category, page, limit }, { signal });
    return { source: 'api', items: data ?? [], pagination };
  },

  async getAchievements({ category, page, limit, signal } = {}) {
    const { data, pagination } = await publicApi.getAchievements({ category, page, limit }, { signal });
    return { source: 'api', items: data ?? [], pagination };
  },

  async getSettings({ signal } = {}) {
    const { data } = await publicApi.getSettings({ signal });
    return {
      source: 'api',
      clubInfo: normalizeApiSettings(data),
    };
  },
};
