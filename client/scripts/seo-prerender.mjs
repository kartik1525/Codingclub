import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { CLUB_INFO } from '../src/data/clubInfo.js';
import { EVENTS } from '../src/data/events.js';
import { PROJECTS } from '../src/data/projects.js';
import { DEFAULT_SOCIAL_IMAGE, NOT_FOUND_SEO, ROUTE_SEO, normalizeSiteOrigin } from '../src/data/seo.js';

const clientDir = fileURLToPath(new URL('../', import.meta.url));
const distDir = path.join(clientDir, 'dist');
const templatePath = path.join(distDir, 'index.html');
const templateHtml = fs.readFileSync(templatePath, 'utf8');

const { VITE_SITE_URL } = loadEnv('production', clientDir, 'VITE_');
const siteOrigin = normalizeSiteOrigin(VITE_SITE_URL);
const socialImage = siteOrigin ? `${siteOrigin}${DEFAULT_SOCIAL_IMAGE}` : DEFAULT_SOCIAL_IMAGE;

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildStructuredData(routePath) {
  if (routePath === '/') {
    return {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: CLUB_INFO.name,
      alternateName: CLUB_INFO.shortName,
      description: CLUB_INFO.missionStatement,
      foundingDate: CLUB_INFO.estYear,
      ...(siteOrigin ? { url: `${siteOrigin}/`, logo: `${siteOrigin}${CLUB_INFO.logo}` } : {}),
      sameAs: [CLUB_INFO.socials.instagram, CLUB_INFO.websiteRepository].filter(Boolean),
      parentOrganization: {
        '@type': 'EducationalOrganization',
        name: CLUB_INFO.institution,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Prayagraj',
          addressRegion: 'Uttar Pradesh',
          addressCountry: 'IN',
        },
      },
    };
  }

  if (routePath === '/events') {
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${CLUB_INFO.name} Events`,
      itemListElement: EVENTS.map((event, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: event.title,
        description: event.tagline,
      })),
    };
  }

  if (routePath === '/projects') {
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${CLUB_INFO.name} Student Projects`,
      itemListElement: PROJECTS.map((project, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: project.title,
        description: project.tagline,
      })),
    };
  }

  return null;
}

function renderHeadTags(routePath, meta) {
  const canonicalUrl = siteOrigin && routePath ? `${siteOrigin}${routePath}` : '';
  const tags = [
    `<title>${escapeAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="robots" content="${escapeAttr(meta.robots)}" />`,
    ...(canonicalUrl ? [`<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`] : []),
    `<meta property="og:type" content="${escapeAttr(meta.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeAttr(CLUB_INFO.name)}" />`,
    ...(canonicalUrl ? [`<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`] : []),
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:image" content="${escapeAttr(socialImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(socialImage)}" />`,
  ];

  if (routePath === '/') {
    tags.push(
      '<link rel="preload" as="image" type="image/webp" imagesrcset="/assets/bbs-students-campus-640w.webp 640w, /assets/bbs-students-campus.webp 1024w" imagesizes="(min-width: 48rem) 50vw, 100vw" />',
    );
  }

  const ldJson = routePath ? buildStructuredData(routePath) : null;
  if (ldJson) {
    tags.push(`<script type="application/ld+json">${JSON.stringify(ldJson)}</script>`);
  }

  return tags.join('\n    ');
}

function injectHead(html, routePath, meta) {
  return html.replace(/<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/, renderHeadTags(routePath, meta));
}

for (const [routePath, meta] of Object.entries(ROUTE_SEO)) {
  const html = injectHead(templateHtml, routePath, meta);
  if (routePath === '/') {
    fs.writeFileSync(templatePath, html);
  } else {
    const routeDir = path.join(distDir, routePath.slice(1));
    fs.mkdirSync(routeDir, { recursive: true });
    fs.writeFileSync(path.join(routeDir, 'index.html'), html);
  }
}

fs.writeFileSync(path.join(distDir, '404.html'), injectHead(templateHtml, null, NOT_FOUND_SEO));

const robotsLines = ['User-agent: *', 'Allow: /'];
if (siteOrigin) {
  robotsLines.push(`Sitemap: ${siteOrigin}/sitemap.xml`);
}
fs.writeFileSync(path.join(distDir, 'robots.txt'), `${robotsLines.join('\n')}\n`);

if (siteOrigin) {
  const urls = Object.keys(ROUTE_SEO)
    .map((routePath) => `  <url>\n    <loc>${escapeAttr(`${siteOrigin}${routePath}`)}</loc>\n  </url>`)
    .join('\n');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap);
}

console.log(
  `Prerendered ${Object.keys(ROUTE_SEO).length} route HTML files + 404.html + robots.txt` +
    (siteOrigin ? ` + sitemap.xml (origin: ${siteOrigin})` : ' (VITE_SITE_URL not set; omitted canonical/sitemap)')
);
