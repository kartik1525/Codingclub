import { expect, test } from '@playwright/test';

async function prepareForVisual(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = [...document.querySelectorAll('img')];
    imgs.forEach(img => { img.loading = 'eager'; });
    await Promise.all(imgs.map(img => img.decode().catch(() => {})));
  });
}

test.describe('Visual regression baselines', () => {
  test('homepage light and dark at desktop, tablet and mobile', async ({ page }) => {
    for (const [theme, width, height] of [
      ['light', 1440, 900],
      ['dark', 1440, 900],
      ['light', 768, 1024],
      ['light', 375, 812],
    ]) {
      await page.setViewportSize({ width, height });
      await page.addInitScript(v => localStorage.setItem('bbs-coding-club-theme', v), theme);
      await page.goto('/');
      await prepareForVisual(page);
      await expect(page).toHaveScreenshot(`home-${theme}-${width}.png`, {
        animations: 'disabled',
        maxDiffPixelRatio: 0.01,
      });
    }
  });

  test('primary internal routes and 404 page at desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [name, route] of [
      ['about', '/about'],
      ['explore-hackathons', '/explore?area=hackathons-innovation'],
      ['projects', '/projects'],
      ['events', '/events'],
      ['team', '/team'],
      ['join', '/join'],
      ['not-found', '/missing-page'],
    ]) {
      await page.goto(route);
      await prepareForVisual(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, {
        animations: 'disabled',
        maxDiffPixelRatio: 0.01,
      });
    }
  });

  test('interactive states: mobile menu, gallery modal, privacy dialog and expanded team profile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await prepareForVisual(page);
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    await expect(page).toHaveScreenshot('mobile-menu-375.png', { animations: 'disabled', maxDiffPixelRatio: 0.01 });
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Privacy Charter' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveScreenshot('privacy-dialog-1440.png', { animations: 'disabled', maxDiffPixelRatio: 0.01 });
    await page.keyboard.press('Escape');

    await page.goto('/events#github-workshop');
    await prepareForVisual(page);
    await page.getByRole('button', { name: 'View photo gallery for Hands-on Workshop: Git & GitHub' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await prepareForVisual(page);
    await expect(page).toHaveScreenshot('gallery-modal-1440.png', { animations: 'disabled', maxDiffPixelRatio: 0.01 });
    await page.keyboard.press('Escape');

    await page.goto('/team');
    await prepareForVisual(page);
    await page.locator('main button[aria-expanded]').first().click();
    await expect(page).toHaveScreenshot('team-expanded-1440.png', { animations: 'disabled', maxDiffPixelRatio: 0.01 });
  });
});
