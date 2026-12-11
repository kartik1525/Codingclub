import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const primaryRoutes = ['/', '/about', '/explore', '/projects', '/events', '/team', '/join', '/missing-page'];
const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoSeriousViolations(page, label) {
  const results = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
  const severe = results.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
  expect(severe, `${label}: ${JSON.stringify(severe.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })))}`).toEqual([]);
  expect(results.violations, `${label} all violations`).toEqual([]);
}

for (const theme of ['light', 'dark']) {
  test(`WCAG 2.2 AA automated audit across all routes in ${theme} theme`, async ({ page }) => {
    test.setTimeout(90000);
    await page.addInitScript(value => localStorage.setItem('bbs-coding-club-theme', value), theme);
    await page.setViewportSize({ width: 1280, height: 900 });

    for (const route of primaryRoutes) {
      await test.step(route, async () => {
        await page.goto(route);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main h1')).toBeVisible();
        await expectNoSeriousViolations(page, `${theme} ${route}`);
      });
    }
  });
}

test('interactive dialogs and mobile menu pass WCAG 2.2 AA audit', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  await expectNoSeriousViolations(page, 'Mobile navigation dialog');
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('button', { name: 'Privacy Charter' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoSeriousViolations(page, 'Privacy Charter dialog');
  await page.keyboard.press('Escape');

  await page.goto('/events#github-workshop');
  await page.getByRole('button', { name: 'View photo gallery for Hands-on Workshop: Git & GitHub' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoSeriousViolations(page, 'Event gallery modal');
  await page.keyboard.press('Escape');
});

test('text scaling and reflow at 320px keeps layout readable without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await expect(page.locator('#home-title')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('landmarks and touch target minimums on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await expect(page.locator('header')).toHaveCount(1);
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('footer')).toHaveCount(1);
  const smallTargets = await page.evaluate(() => {
    const selectors = ['.site-header button', '.site-header a', '.home-hero__actions a', '.home-join__actions a'];
    return selectors
      .flatMap(sel => [...document.querySelectorAll(sel)])
      .filter(el => el.getClientRects().length > 0)
      .filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width < 44 || rect.height < 44;
      })
      .map(el => el.textContent.trim() || el.getAttribute('aria-label'));
  });
  expect(smallTargets).toEqual([]);
});
