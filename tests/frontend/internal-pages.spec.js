import { expect, test } from '@playwright/test';
import { expectUnobstructedAnchor, viewports } from './helpers.js';

const routes = ['/about', '/explore', '/departments', '/events', '/projects', '/team', '/join', '/missing-page'];

for (const theme of ['light', 'dark']) {
  for (const width of viewports) {
    test(`internal routes fit at ${width}px in ${theme} mode`, async ({ page, baseURL }) => {
      test.setTimeout(90000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() !== 'error') return;
        const source = message.location().url;
        if (!source || source.startsWith(baseURL)) errors.push(message.text());
      });
      page.on('response', response => {
        if (response.status() >= 400 && response.request().resourceType() === 'image') errors.push(response.url());
      });
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => localStorage.setItem('bbs-coding-club-theme', value), theme);

      for (const route of routes) {
        await test.step(route, async () => {
          await page.goto(route, { waitUntil: 'domcontentloaded' });
          const heading = page.locator('main h1');
          await expect(heading).toBeVisible();
          await expect(heading).toHaveCount(1);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await page.evaluate(() => document.fonts.ready);
          const images = await page.locator('main img').evaluateAll(async nodes => {
            await Promise.all(nodes.map(image => { image.loading = 'eager'; return image.decode().catch(() => {}); }));
            return nodes.filter(image => !image.naturalWidth).map(image => image.getAttribute('src'));
          });
          expect(images).toEqual([]);

          const layout = await page.locator('main').evaluate(main => {
            const root = document.documentElement;
            const controlSelector = 'button, a, input:not([type=hidden]), select, textarea, h1, h2, h3';
            const bounds = [...main.querySelectorAll(controlSelector)].filter(node => node.getClientRects().length);
            const clipped = bounds.filter(node => {
              const rect = node.getBoundingClientRect();
              return rect.left < -1 || rect.right > root.clientWidth + 1
                || (node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 2);
            }).map(node => node.textContent.trim() || node.id);
            const hierarchy = [...main.querySelectorAll('h1,h2,h3')].map(node => Number(node.tagName.slice(1)));
            const title = main.querySelector('.in-header h1');
            const rgb = color => color.match(/\d+/g).slice(0, 3).map(Number);
            const luminance = color => rgb(color).reduce((sum, channel, i) => {
              const value = channel / 255;
              return sum + [0.2126, 0.7152, 0.0722][i] * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
            }, 0);
            const fg = luminance(getComputedStyle(title).color);
            const bg = luminance(getComputedStyle(title.closest('.in-header')).backgroundColor);
            return {
              overflow: root.scrollWidth - root.clientWidth,
              clipped,
              headingOrder: hierarchy.every((level, i) => i === 0 || level <= hierarchy[i - 1] + 1),
              contrast: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05),
            };
          });
          expect(layout.overflow).toBeLessThanOrEqual(1);
          expect(layout.clipped).toEqual([]);
          expect(layout.headingOrder).toBe(true);
          expect(layout.contrast).toBeGreaterThanOrEqual(4.5);
          expect(errors).toEqual([]);
        });
      }
    });
  }
}

test('About preserves principle destinations and membership navigation', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  const principles = page.getByRole('region', { name: 'How we work together' });
  for (const [label, route] of [
    ['Browse workshops', '/events'], ['Explore technical areas', '/explore'],
    ['Browse competitions', '/events'], ['Meet the community', '/join'],
  ]) await expect(principles.getByRole('link', { name: label })).toHaveAttribute('href', route);
  await expect(page.getByRole('region', { name: 'Community highlights' })).toContainText('2025');
  await page.getByRole('link', { name: 'Join the community' }).click();
  await expect(page).toHaveURL('/join');
});

test('Explore selection works by keyboard and carries contribution preselection to Join', async ({ page }) => {
  await page.goto('/departments?track=ai-ml');
  const selected = page.getByRole('radio', { name: 'AI & Machine Learning' });
  await expect(selected).toBeChecked();
  const hackathons = page.getByRole('radio', { name: 'Hackathons & Innovation' });
  await hackathons.focus();
  await page.keyboard.press('Space');
  await expect(hackathons).toBeChecked();
  await expect(selected).not.toBeChecked();
  await expect(page.getByRole('heading', { name: 'Hackathons & Innovation' })).toBeVisible();
  await page.getByRole('link', { name: 'Explore ways to contribute' }).click();
  await expect(page).toHaveURL('/join?area=hackathons#application');
  await expectUnobstructedAnchor(page, 'application');
  await expect(page.getByRole('radio', { name: 'Hackathons & Innovation' })).toBeChecked();

  await page.goto('/explore?area=unknown-track');
  await expect(page.getByRole('radio', { name: 'DSA & Competitive Programming' })).toBeChecked();
});

test('event filters handle empty results and reset without reviving expired registration', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T06:00:00Z'));
  await page.goto('/events#sih-internal-2026');
  await expectUnobstructedAnchor(page, 'sih-internal-2026');
  const notice = page.locator('#sih-internal-2026');
  await expect(notice).toContainText('Status unconfirmed');
  await expect(notice.getByRole('link', { name: 'Register for event' })).toHaveCount(0);
  await page.getByRole('button', { name: 'UPCOMING', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No upcoming events match' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.getByRole('button', { name: 'WORKSHOPS', exact: true }).click();
  await expect(page.getByRole('button', { name: 'WORKSHOPS', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'COMPLETED', exact: true }).click();
  await expect(page.locator('main article')).toHaveCount(2);
});

test('event gallery supports swipe input, Escape and focus restoration', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/events#github-workshop');
  const trigger = page.getByRole('button', { name: 'View photo gallery for Hands-on Workshop: Git & GitHub' });
  await trigger.click();
  const gallery = page.getByRole('dialog');
  await expect(gallery.getByRole('button', { name: /Close gallery/ })).toBeFocused();
  await gallery.evaluate(node => {
    for (const [type, property, clientX] of [['touchstart', 'touches', 235], ['touchend', 'changedTouches', 115]]) {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, property, { value: [{ clientX, clientY: 160 }] });
      node.dispatchEvent(event);
    }
  });
  await expect(gallery).toContainText('PHOTO 02 OF 04');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('the Yukti gallery destination remains available without disputed photos', async ({ page }) => {
  await page.goto('/events#yukti-1.0');
  const trigger = page.getByRole('button', { name: 'View photo gallery for Yukti 1.0' });
  await trigger.click();
  const gallery = page.getByRole('dialog', { name: 'Yukti 1.0 photo gallery' });
  await expect(gallery).toContainText('Verified photos are currently unavailable');
  await expect(gallery.locator('img')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('Projects retains filters, verified source and the submission invitation', async ({ page }) => {
  await page.goto('/projects');
  await expect(page.getByRole('link', { name: 'View source on GitHub' })).toHaveAttribute('href', 'https://github.com/kartik1525/Codingclub');
  await page.getByRole('button', { name: 'HACKATHON MVPS' }).click();
  await expect(page.getByRole('heading', { name: 'SIH Campus Evaluation Hub' })).toBeVisible();
  await expect(page.locator('main article a, main article img')).toHaveCount(0);
  await page.getByRole('button', { name: 'MEMBER REPOS' }).click();
  await expect(page.getByRole('heading', { name: 'No published projects in this category' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Contact the club' })).toHaveAttribute('href', 'mailto:contact@bbscodingclub.org');
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.locator('main article')).toHaveCount(2);
});

test('Team keeps ten profiles, square portraits and accurate club-wide contacts', async ({ page }) => {
  await page.goto('/team');
  await expect(page.locator('main article')).toHaveCount(10);
  const missing = page.locator('main article').filter({ has: page.getByRole('heading', { name: 'Akarshit Singh' }) });
  await expect(missing.locator('.in-portrait')).toHaveText('AS');
  await expect(missing.locator('img')).toHaveCount(0);
  const profile = missing.getByRole('button', { name: 'Responsibilities for Akarshit Singh' });
  await profile.focus();
  await page.keyboard.press('Enter');
  await expect(profile).toHaveAttribute('aria-expanded', 'true');
  await expect(missing.locator('[id^=responsibilities-]')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Email the club' })).toHaveAttribute('href', 'mailto:contact@bbscodingclub.org');
  for (const portrait of await page.locator('.in-portrait').all()) {
    const box = await portrait.boundingBox();
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
  }
});

test('Join keeps alias preselection, unavailable application state and WhatsApp destination', async ({ page }) => {
  await page.goto('/join?dept=media-documentation');
  await expect(page.getByRole('radio', { name: 'Media & Documentation' })).toBeChecked();
  await page.getByRole('link', { name: 'Explore organizing roles' }).click();
  await expectUnobstructedAnchor(page, 'application');
  await page.getByText('Events & Operations', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Events & Operations' })).toBeChecked();
  await expect(page.locator('#contribution-title')).toHaveText('Events & Operations');
  await expect(page.locator('#application-status')).toContainText('Online applications are currently unavailable.');
  await expect(page.locator('main form, main input[type="email"], main input[type="text"], main textarea')).toHaveCount(0);
  await expect(page.getByText(/application submitted|successfully submitted/i)).toHaveCount(0);
  await expect(page.locator('main').getByRole('link', { name: 'Join on WhatsApp' })).toHaveAttribute('href', /^https:\/\/chat\.whatsapp\.com\//);
  await expect(page.locator('#application').getByRole('link', { name: 'Email the club' })).toHaveAttribute('href', 'mailto:contact@bbscodingclub.org');
});

test('unknown routes recover and theme preference is retained across internal routes', async ({ page }) => {
  await page.goto('/unknown/bbs-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.getByRole('link', { name: 'Browse events' }).click();
  await expect(page).toHaveURL('/events');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/another-missing-page');
  await page.getByRole('link', { name: 'Return Home' }).click();
  await expect(page).toHaveURL('/');
});
