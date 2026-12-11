import { CLUB_INFO } from './clubInfo.js';

export const DEFAULT_SOCIAL_IMAGE = '/bbs-logo.jpg';

export function normalizeSiteOrigin(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return '';
  const trimmed = rawValue.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local')
    ) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export const ROUTE_SEO = {
  '/': {
    title: `${CLUB_INFO.name} — ${CLUB_INFO.tagline}`,
    description: `${CLUB_INFO.name} is a student-led coding community at ${CLUB_INFO.institution} (${CLUB_INFO.fullCampusLocation}) where students learn together, build software, and compete in hackathons.`,
    robots: 'index, follow',
    ogType: 'website',
  },
  '/about': {
    title: `About — ${CLUB_INFO.name}`,
    description: `How ${CLUB_INFO.name} started at ${CLUB_INFO.institution}, our student-led ethos, and what members learn and build together.`,
    robots: 'index, follow',
    ogType: 'website',
  },
  '/explore': {
    title: `Technical Areas — ${CLUB_INFO.name}`,
    description: `Explore the technical areas at ${CLUB_INFO.name}: Competitive Programming & DSA, Web & Full-Stack, AI & Machine Learning, and Open Source & Systems.`,
    robots: 'index, follow',
    ogType: 'website',
  },
  '/projects': {
    title: `Student Projects — ${CLUB_INFO.name}`,
    description: `Software, tools, and open-source projects built by students at ${CLUB_INFO.name}.`,
    robots: 'index, follow',
    ogType: 'website',
  },
  '/events': {
    title: `Events & Activities — ${CLUB_INFO.name}`,
    description: `Workshops, study jams, and campus hackathons hosted by ${CLUB_INFO.name} at ${CLUB_INFO.institution}.`,
    robots: 'index, follow',
    ogType: 'website',
  },
  '/team': {
    title: `Team & Leadership — ${CLUB_INFO.name}`,
    description: `Meet the student leadership team and coordinators organizing activities at ${CLUB_INFO.name}.`,
    robots: 'index, follow',
    ogType: 'website',
  },
  '/join': {
    title: `Join the Club — ${CLUB_INFO.name}`,
    description: `Connect with ${CLUB_INFO.name} on WhatsApp, join community discussions, and explore ways to contribute at ${CLUB_INFO.institution}.`,
    robots: 'index, follow',
    ogType: 'website',
  },
};

export const NOT_FOUND_SEO = {
  title: `Page Not Found — ${CLUB_INFO.name}`,
  description: `The requested page could not be found on the ${CLUB_INFO.name} website.`,
  robots: 'noindex, nofollow',
  ogType: 'website',
};

export function getRouteSeo(pathname) {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const canonicalPath = normalized === '/departments' ? '/explore' : normalized;
  const meta = ROUTE_SEO[canonicalPath];
  if (!meta) return { ...NOT_FOUND_SEO, canonicalPath: null };
  return { ...meta, canonicalPath };
}
