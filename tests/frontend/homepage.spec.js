import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { expectUnobstructedAnchor, viewports } from './helpers.js';

const captureHeights = { 375: 812, 768: 1024, 1440: 900 };
const sections = ['hero', 'stats', 'about', 'areas', 'events', 'projects', 'team', 'gallery', 'terminal', 'join'];

async function loadLocalPhotos(page) {
  return page.locator('main img').evaluateAll(async images => {
    await Promise.all(images.map(async image => {
      image.loading = 'eager';
      await image.decode().catch(() => {});
    }));
    return images.filter(image => !image.naturalWidth).map(image => image.getAttribute('src'));
  });
}

for (const theme of ['light', 'dark']) {
  for (const width of viewports) {
    test(`homepage layout at ${width}px in ${theme} mode`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(String(error)));
      await page.setViewportSize({ width, height: captureHeights[width] || 900 });
      await page.addInitScript(value => localStorage.setItem('bbs-coding-club-theme', value), theme);
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);

      const hero = page.locator('#hero');
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(hero.getByRole('heading', { level: 1 })).toHaveText(/Where ideas\s+become innovation\./);
      await expect(hero.getByRole('link', { name: 'Join the Club' })).toBeVisible();
      await expect(hero.getByRole('link', { name: 'Explore areas' })).toBeVisible();
      await expect(hero.locator('img')).toHaveAttribute('fetchpriority', 'high');
      await expect(page.locator('main section > div h1')).toHaveCount(1);
      await expect(page.locator('main section[id]')).toHaveCount(sections.length);
      expect(await page.locator('main section[id]').evaluateAll(nodes => nodes.map(node => node.id))).toEqual(sections);
      expect(await loadLocalPhotos(page)).toEqual([]);

      const layout = await hero.evaluate(section => {
        const root = document.documentElement;
        const copy = section.querySelector('.home-hero__copy').getBoundingClientRect();
        const photo = section.querySelector('figure').getBoundingClientRect();
        const heading = section.querySelector('h1');
        const headRect = heading.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(heading);
        const visibleText = [...range.getClientRects()].every(line => line.right <= headRect.right + 2 && line.left >= headRect.left - 2);
        const buttons = [...section.querySelectorAll('.home-hero__actions a')].map(node => node.getBoundingClientRect());
        return {
          overflow: root.scrollWidth - root.clientWidth,
          split: copy.right <= photo.left,
          stacked: copy.bottom <= photo.top,
          visibleText,
          buttonsFit: buttons.every(rect => rect.left >= copy.left && rect.right <= copy.right + 1 && rect.height >= 44),
        };
      });
      expect(layout.overflow).toBeLessThanOrEqual(1);
      expect(layout.visibleText).toBe(true);
      expect(layout.buttonsFit).toBe(true);
      expect(width >= 768 ? layout.split : layout.stacked).toBe(true);
      expect(await page.locator('.home-leader__portrait').evaluateAll(portraits => portraits.every(portrait => {
        const { width, height } = portrait.getBoundingClientRect();
        return Math.abs(width - height) <= 1;
      }))).toBe(true);
      expect(errors).toEqual([]);

      const colorPairs = await page.evaluate(() => {
        const luminance = color => color.match(/\d+/g).slice(0, 3).map(Number).reduce((total, channel, i) => {
          const srgb = channel / 255;
          const linear = srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
          return total + [0.2126, 0.7152, 0.0722][i] * linear;
        }, 0);
        return [
          ['.home-hero__intro', '#hero'], ['.home-kicker', '#hero'],
          ['#hero-join-btn', '#hero-join-btn'], ['.home-area p', '.home-area'],
          ['#gallery .home-text-link', '#gallery'],
        ].map(([text, surface]) => {
          const a = luminance(getComputedStyle(document.querySelector(text)).color);
          const b = luminance(getComputedStyle(document.querySelector(surface)).backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
      });
      expect(Math.min(...colorPairs)).toBeGreaterThanOrEqual(4.5);

      if (captureHeights[width] && process.env.BBS_HOME_REVIEW_DIR) {
        const folder = path.resolve(process.env.BBS_HOME_REVIEW_DIR);
        await mkdir(folder, { recursive: true });
        await page.screenshot({ path: path.join(folder, `after-${theme}-${width}.jpg`), type: 'jpeg', quality: 85, fullPage: true, animations: 'disabled' });
      }
    });
  }
}

test('homepage actions reach Explore, Events, Projects, Team and Join', async ({ page }) => {
  await page.goto('/');
  await page.locator('#hero').getByRole('link', { name: 'Explore areas' }).click();
  await expect(page).toHaveURL('/#areas');
  await expectUnobstructedAnchor(page, 'areas');
  const paths = [
    ['About the Club', '/about'], ['Explore all areas', '/explore'], ['View all events', '/events'],
    ['View all projects', '/projects'], ['Meet the full team', '/team'], ['Join the Club', '/join'],
  ];
  for (const [label, destination] of paths) {
    await page.goto('/');
    await page.locator('main').getByRole('link', { name: label, exact: true }).first().click();
    await expect(page).toHaveURL(destination);
  }
  await page.goto('/#join');
  await expect(page.locator('#join').getByRole('link', { name: 'Join on WhatsApp' })).toHaveAttribute('href', /^https:\/\/chat\.whatsapp\.com\//);
});

test('area previews are usable by keyboard and pass the selected area to Explore', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/#areas');
  const areas = page.locator('#areas');
  const preview = areas.getByRole('button', { name: 'Preview AI & Machine Learning topics' });
  await expect(preview).toHaveAttribute('aria-expanded', 'false');
  await preview.focus();
  await expect(preview).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(preview).toHaveAttribute('aria-expanded', 'true');
  await expect(areas.locator('#home-area-ai-ml')).toBeVisible();
  await areas.getByRole('link', { name: 'AI & Machine Learning' }).click();
  await expect(page).toHaveURL('/explore?area=ai-ml');
  await expect(page.getByRole('radio', { name: 'AI & Machine Learning' })).toBeChecked();
});

test('event status reflects the campus date and preserves confirmed archives', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T05:00:00Z'));
  await page.goto('/#events');
  const events = page.locator('#events');
  const expired = events.getByRole('article').filter({ hasText: 'SIH Internal Campus Hackathon' });
  await expect(events.getByText('No upcoming events are currently listed.', { exact: false })).toBeVisible();
  await expect(expired).toContainText('Status unconfirmed');
  await expect(expired.getByRole('link', { name: 'Register' })).toHaveCount(0);
  await expect(expired).not.toContainText('Archive');
  const workshop = events.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Hands-on Workshop: Git & GitHub', exact: true }) });
  await expect(workshop).toContainText('Archive');
  await expired.getByRole('link', { name: /Event details/ }).click();
  await expect(page).toHaveURL('/events#sih-internal-2026');
  await expectUnobstructedAnchor(page, 'sih-internal-2026');
  const destination = page.locator('#sih-internal-2026');
  await expect(destination.getByRole('link', { name: /Register for event/i })).toHaveCount(0);
  await expect(destination).toContainText('Registration closed');
  await page.clock.setFixedTime(new Date('2026-09-06T18:35:00Z'));
  await page.goto('/');
  await expect(expired).toContainText('Upcoming');
  await expect(expired.getByRole('link', { name: 'Register for event' })).toHaveAttribute('href', /^https:\/\/docs\.google\.com\/forms\//);
});

test('project previews show real records and avoid fragment demo destinations', async ({ page }) => {
  await page.goto('/#projects');
  const projects = page.locator('#projects');
  await expect(projects.getByRole('article')).toHaveCount(2);
  await expect(projects.getByText('Earlier version of the club site')).toBeVisible();
  await expect(projects.locator('a[href^="#"]')).toHaveCount(0);
  await expect(projects.getByRole('link', { name: 'Website source on GitHub' })).toHaveAttribute('href', /^https:\/\/github\.com\/[^/]+\/[^/]+$/);
});

test('workshop gallery uses lazy images and restores keyboard focus on close', async ({ page }) => {
  await page.goto('/#gallery');
  const gallery = page.locator('#gallery');
  await expect(gallery.locator('img[loading="lazy"][width][height]')).toHaveCount(3);
  const photo = gallery.getByRole('button', { name: /Open workshop photo 2/ });
  await photo.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /Git & GitHub photo gallery/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Close gallery/ })).toBeFocused();
  await expect(dialog).toContainText('PHOTO 02 OF 03');
  await page.keyboard.press('ArrowRight');
  await expect(dialog).toContainText('PHOTO 03 OF 03');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(photo).toBeFocused();
  await gallery.getByRole('link', { name: 'Find the event gallery' }).click();
  await expect(page).toHaveURL('/events#github-workshop');
  await expectUnobstructedAnchor(page, 'github-workshop');
});

test('leadership portraits fall back to initials if the image fails', async ({ page }) => {
  await page.route('**/assets/team/kartikeya.*', route => route.abort());
  await page.goto('/#team');
  const leader = page.locator('.home-leader').filter({ hasText: 'Kartikeya Singh' });
  await leader.scrollIntoViewIfNeeded();
  await expect(leader.locator('.home-leader__portrait')).toHaveText('KS');
  await leader.getByText('Profile details').click();
  await expect(leader.getByRole('link', { name: 'Email' })).toHaveAttribute('href', /^mailto:/);
});

test('terminal wraps long entries on mobile and retains clear and recall', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto('/#terminal');
  const input = page.getByRole('textbox', { name: 'Terminal command' });
  const log = page.getByRole('log');
  const longCommand = 'unknown'.repeat(30);
  await input.fill(longCommand);
  await input.press('Enter');
  await expect(log).toContainText('command not found');
  expect(await log.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await input.press('ArrowUp');
  await expect(input).toHaveValue(longCommand);
  await input.fill('clear');
  await input.press('Enter');
  await expect(log).toBeEmpty();
});

test('reduced motion leaves hero, image and CTA ready without animation transforms', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#hero figure')).toHaveCSS('transform', 'none');
  await expect(page.locator('#hero figure')).toHaveCSS('opacity', '1');
  await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
  await expect(page.locator('#hero').getByRole('link', { name: 'Join the Club' })).toBeEnabled();
});
