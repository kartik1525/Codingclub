import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { normalizeSiteOrigin } from '../../client/src/data/seo.js';

test('route-level code splitting defers internal pages and modals until needed', async ({ page }) => {
  const jsRequests = [];
  page.on('response', response => {
    const url = response.url();
    if (url.includes('/assets/') && url.endsWith('.js')) {
      jsRequests.push(path.basename(new URL(url).pathname));
    }
  });

  await page.goto('/');
  await expect(page.locator('#home-title')).toBeVisible();

  const initialChunks = [...jsRequests];
  expect(initialChunks.some(name => /^(AboutPage|ExplorePage|ProjectsPage|EventsPage|TeamPage|JoinPage|EventGalleryModal|SystemModals)-/.test(name))).toBe(false);
  expect(initialChunks.some(name => /gsap/i.test(name))).toBe(false);

  await page.getByRole('button', { name: 'Privacy Charter' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect.poll(() => jsRequests.some(name => /^SystemModals-/.test(name))).toBe(true);
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Events', exact: true }).first().click();
  await expect(page).toHaveURL('/events');
  await expect.poll(() => jsRequests.some(name => /^EventsPage-/.test(name))).toBe(true);
});

test('responsive WebP picture sources, priorities and lazy loading are applied', async ({ page }) => {
  await page.goto('/');
  const heroImg = page.locator('#hero picture img');
  await expect(heroImg).toHaveAttribute('fetchpriority', 'high');
  expect(await heroImg.getAttribute('loading')).toBeNull();
  const heroSource = page.locator('#hero picture source[type="image/webp"]');
  await expect(heroSource).toHaveAttribute('srcset', /bbs-students-campus-640w\.webp 640w, \/assets\/bbs-students-campus\.webp 1024w/);
  await expect(heroSource).toHaveAttribute('sizes', /\(min-width: 48rem\) 50vw, 100vw/);

  const belowFoldCount = await page.locator('#about img[loading="lazy"], #projects img[loading="lazy"], #gallery img[loading="lazy"]').count();
  expect(belowFoldCount).toBeGreaterThanOrEqual(5);
});

test('network resilience handles delayed images, failed chunks and rapid navigation', async ({ page }) => {
  await page.route('**/assets/bbs-college.*', async route => {
    await new Promise(resolve => setTimeout(resolve, 200));
    await route.continue();
  });
  await page.goto('/');
  await expect(page.locator('#hero picture img')).toBeVisible();

  // Rapid navigation between routes without uncaught errors
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  for (const route of ['/about', '/explore', '/projects', '/events', '/team', '/join']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main h1')).toBeVisible();
  }
  expect(pageErrors).toEqual([]);

  // Failed async route chunk triggers ErrorBoundary recovery UI
  await page.route('**/assets/ProjectsPage-*.js', route => route.abort());
  await page.goto('/about');
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Unable to load this page' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload page' })).toBeVisible();
});

test('static dist HTML, SEO metadata, robots, caching rules and Yukti exclusion', async () => {
  const distDir = path.resolve('client/dist');
  const routeFiles = [
    ['index.html', 'BBS Coding Club — Build. Learn. Compete. Connect.', 'index, follow'],
    ['about/index.html', 'About — BBS Coding Club', 'index, follow'],
    ['explore/index.html', 'Technical Areas — BBS Coding Club', 'index, follow'],
    ['projects/index.html', 'Student Projects — BBS Coding Club', 'index, follow'],
    ['events/index.html', 'Events & Activities — BBS Coding Club', 'index, follow'],
    ['team/index.html', 'Team & Leadership — BBS Coding Club', 'index, follow'],
    ['join/index.html', 'Join the Club — BBS Coding Club', 'index, follow'],
    ['404.html', 'Page Not Found — BBS Coding Club', 'noindex, nofollow'],
  ];

  for (const [relPath, expectedTitle, expectedRobots] of routeFiles) {
    const html = fs.readFileSync(path.join(distDir, relPath), 'utf8');
    expect(html, relPath).toContain(`<title>${expectedTitle}</title>`);
    expect(html, relPath).toContain(`<meta name="robots" content="${expectedRobots}"`);
    expect(html, relPath).toContain('<meta property="og:title"');
    expect(html, relPath).toContain('<meta name="twitter:card" content="summary_large_image"');
    expect(html, relPath).not.toMatch(/localhost|127\.0\.0\.1|bbscodingclub\.org\//i);
  }

  const homeHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const ldMatch = homeHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  expect(ldMatch).not.toBeNull();
  const jsonLd = JSON.parse(ldMatch[1]);
  expect(jsonLd['@type']).toBe('Organization');
  expect(jsonLd.name).toBe('BBS Coding Club');

  const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
  expect(robots).toContain('User-agent: *');
  expect(robots).toContain('Allow: /');

  const headers = fs.readFileSync(path.resolve('client/public/_headers'), 'utf8');
  expect(headers).toContain('/assets/*-*.js');
  expect(headers).toContain('/assets/*-*.css');
  expect(headers).not.toMatch(/\/fonts\/\*\s*\n\s*Cache-Control:[^\n]*immutable/);

  // Ensure disputed Yukti photography is excluded from dist
  expect(fs.existsSync(path.join(distDir, 'assets/events/yukti1.0'))).toBe(false);

  // Verify normalizeSiteOrigin accepts valid HTTPS origin and rejects localhost
  expect(normalizeSiteOrigin('https://example.edu/')).toBe('https://example.edu');
  expect(normalizeSiteOrigin('http://localhost:4177')).toBe('');
});
