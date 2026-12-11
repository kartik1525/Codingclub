import { expect, test } from '@playwright/test';
import { expectUnobstructedAnchor, viewports } from './helpers.js';

function primaryNav(page) {
  return page.locator('.site-header').getByRole('navigation', { name: 'Primary navigation' });
}

function mobileTrigger(page) {
  return page.getByRole('button', { name: 'Open navigation menu' });
}

test('light defaults on a dark OS and both preferences survive reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#desktop-join-btn')).toHaveCSS('background-color', 'rgb(255, 198, 52)');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('desktop routes update active links, focus and browser history', async ({ page }) => {
  await page.goto('/');
  for (const [label, path] of [['About', '/about'], ['Explore', '/explore'], ['Projects', '/projects'], ['Events', '/events'], ['Team', '/team'], ['Home', '/']]) {
    const link = primaryNav(page).getByRole('link', { name: label, exact: true });
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('main')).toBeFocused();
  }
  await page.goBack();
  await expect(page).toHaveURL('/team');
  await page.goForward();
  await expect(page).toHaveURL('/');
  await page.locator('#desktop-join-btn').click();
  await expect(page).toHaveURL('/join');
});

test('legacy Departments path and Explore and Join query aliases', async ({ page }) => {
  for (const query of ['area', 'track', 'dept']) {
    await page.goto(`/departments?${query}=ai-ml`);
    await expect(primaryNav(page).getByRole('link', { name: 'Explore' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('radio', { name: 'AI & Machine Learning' })).toBeChecked();
    await page.goto(`/join?${query}=events-operations`);
    await expect(page.getByRole('radio', { name: 'Events & Operations' })).toBeChecked();
  }
});

for (const width of [375, 768]) {
  test(`mobile menu supports keyboard, theme switching and routing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const trigger = mobileTrigger(page);
    await trigger.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Menu' });
    const close = dialog.getByRole('button', { name: 'Close navigation menu' });
    await expect(close).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Switch to dark theme' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await dialog.getByRole('button', { name: 'Switch to light theme' }).click();
    await dialog.getByRole('link', { name: 'Projects' }).click();
    await expect(page).toHaveURL('/projects');
    await expect(dialog).toBeHidden();
    await expect(page.locator('main')).toBeFocused();
    await trigger.click();
    await expect(dialog.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'page');
    await close.click();
    await expect(trigger).toBeFocused();
  });
}

test('the mobile menu closes and returns focus when desktop navigation appears', async ({ page }) => {
  await page.setViewportSize({ width: 1023, height: 900 });
  await page.goto('/');
  await mobileTrigger(page).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden();
  await expect(page.locator('.site-header .site-brand')).toBeFocused();
  await expect(primaryNav(page)).toBeVisible();
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`sticky header, skip link and fragments at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toBeAttached();
    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();
    await page.keyboard.press('Enter');
    await expectUnobstructedAnchor(page, 'main-content');
    await page.getByRole('link', { name: 'Explore areas', exact: true }).click();
    await expectUnobstructedAnchor(page, 'areas');
    await page.goto('/#stats');
    await expectUnobstructedAnchor(page, 'stats');
    await page.goto('/join?area=events-operations#application');
    await expectUnobstructedAnchor(page, 'application');
    await page.getByRole('link', { name: 'Back to top' }).click();
    await expect(page.locator('#page-top')).toBeFocused();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}

test('footer links preserve cross-route fragments and policy dialog focus', async ({ page }) => {
  await page.goto('/team');
  await page.getByRole('link', { name: 'Community Highlights' }).click();
  await expect(page).toHaveURL('/#stats');
  await expectUnobstructedAnchor(page, 'stats');
  for (const title of ['Privacy Charter', 'Code of Conduct']) {
    const trigger = page.getByRole('button', { name: title });
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test('terminal accepts commands and recalls history', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Terminal command' });
  await input.fill('help');
  await input.press('Enter');
  await expect(page.getByRole('log')).toContainText('AVAILABLE COMMANDS');
  await expect(input).toHaveValue('');
  await input.press('ArrowUp');
  await expect(input).toHaveValue('help');
});

test('Events filters and gallery keyboard actions remain available', async ({ page }) => {
  await page.goto('/events');
  await page.getByRole('button', { name: 'WORKSHOPS', exact: true }).click();
  const trigger = page.getByRole('button', { name: 'View photo gallery for Hands-on Workshop: Git & GitHub' });
  await trigger.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog')).toContainText('PHOTO 02 OF 04');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('Project filtering and the Join WhatsApp destination are available', async ({ page }) => {
  await page.goto('/projects');
  await page.getByRole('button', { name: 'WEB SYSTEMS' }).click();
  await expect(page.getByRole('heading', { name: 'BBS Coding Club Digital Platform' })).toBeVisible();
  await page.goto('/join');
  await expect(page.locator('main a[href^="https://chat.whatsapp.com/"]').first()).toBeVisible();
});

test('header controls fit across all eight required widths', async ({ page }) => {
  await page.goto('/');
  for (const width of viewports) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.locator('.site-header').evaluate(header => {
      const brand = header.querySelector('.site-brand').getBoundingClientRect();
      const nav = header.querySelector('nav').getBoundingClientRect();
      const actions = header.querySelector('.site-header__actions').getBoundingClientRect();
      return brand.right <= (nav.width ? nav.left : actions.left) && (!nav.width || nav.right <= actions.left) && actions.right <= document.documentElement.clientWidth;
    }), `header at ${width}px`).toBe(true);
  }
});

test('native fragment navigation works with Lenis active', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\blenis\b/);
  await page.getByRole('link', { name: 'Explore areas', exact: true }).click();
  await expectUnobstructedAnchor(page, 'areas');
});

test('Team profiles expand and collapse', async ({ page }) => {
  await page.goto('/team');
  const profile = page.locator('main button[aria-expanded]').first();
  await expect(profile).toHaveAttribute('aria-expanded', 'false');
  await profile.click();
  await expect(profile).toHaveAttribute('aria-expanded', 'true');
  await profile.click();
  await expect(profile).toHaveAttribute('aria-expanded', 'false');
});
