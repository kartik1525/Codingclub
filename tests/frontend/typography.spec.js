import { expect, test } from '@playwright/test';
import { viewports } from './helpers.js';

async function loadedFonts(page, samples) {
  await page.evaluate(() => document.fonts.ready);
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument');
    for (const [selector, family, weight] of samples) {
      const element = page.locator(selector).first();
      await expect(element).toHaveCSS('font-family', new RegExp(family));
      await expect(element).toHaveCSS('font-weight', String(weight));
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      expect(fonts.some(font => font.isCustomFont && font.familyName.includes(family) && font.glyphCount > 0), selector).toBe(true);
    }
  } finally {
    await cdp.detach();
  }
}

test('homepage renders local institutional fonts and loads only current font assets', async ({ page, baseURL }) => {
  const requests = [];
  const responses = [];
  page.on('request', request => requests.push(request.url()));
  page.on('response', response => {
    if (response.request().resourceType() === 'font') responses.push({ url: response.url(), status: response.status() });
  });
  await page.goto('/');
  await loadedFonts(page, [
    ['#home-title', 'Asap Condensed', 600],
    ['.home-stats dd', 'Asap Condensed', 600],
    ['.home-hero__intro', 'Poppins', 400],
    ['.site-nav__link', 'Poppins', 600],
    ['#hero-join-btn', 'Poppins', 600],
    ['.home-area__title', 'Poppins', 600],
    ['.home-event .home-item-title', 'Asap Condensed', 600],
    ['#terminal [role="log"] > div:first-child span:last-child', 'JetBrains Mono', 600],
    ['.site-footer__heading', 'Asap Condensed', 600],
  ]);
  const files = [...new Set(responses.map(response => new URL(response.url).pathname))];
  expect(files).toEqual(expect.arrayContaining([
    '/fonts/asap-condensed-600.woff2', '/fonts/poppins-400.woff2', '/fonts/poppins-600.woff2', '/fonts/jetbrains-mono.woff2',
  ]));
  expect(responses.every(response => response.status === 200 && new URL(response.url).origin === new URL(baseURL).origin)).toBe(true);
  expect(requests.filter(url => /fonts\.googleapis\.com|fonts\.gstatic\.com|(?:space[-+ ]grotesk|\/inter[-.]).*\.(?:woff2?|css)/i.test(url))).toEqual([]);
});

test('internal headings, card titles, gallery and forms render their assigned weights', async ({ page }) => {
  await page.goto('/projects');
  await loadedFonts(page, [
    ['.in-header h1', 'Asap Condensed', 600],
    ['.in-project h2', 'Poppins', 600],
    ['.in-project__credits', 'Poppins', 400],
    ['.in-callout h2', 'Asap Condensed', 700],
  ]);
  await page.goto('/events#github-workshop');
  await loadedFonts(page, [
    ['.in-event h3', 'Asap Condensed', 600],
    ['.in-event__date', 'Poppins', 600],
    ['.in-event__labels span', 'Poppins', 500],
  ]);
  await page.getByRole('button', { name: 'View photo gallery for Hands-on Workshop: Git & GitHub' }).click();
  await loadedFonts(page, [['.event-gallery-dialog h2', 'Asap Condensed', 600]]);
  await page.keyboard.press('Escape');
  await page.goto('/join#application');
  await loadedFonts(page, [['.in-control', 'Poppins', 600]]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await loadedFonts(page, [['.mobile-navigation h2', 'Asap Condensed', 600], ['.mobile-navigation .site-nav__link', 'Poppins', 600]]);
});

test('loaded fonts keep hero and navigation labels inside their controls at all widths', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of viewports) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.evaluate(() => {
      const title = document.querySelector('#home-title');
      const hero = title.closest('.home-hero__copy').getBoundingClientRect();
      const heading = title.getBoundingClientRect();
      const titleRange = document.createRange();
      titleRange.selectNodeContents(title);
      const lines = [...new Set([...titleRange.getClientRects()].filter(rect => rect.width).map(rect => Math.round(rect.top)))];
      const nav = document.querySelector('.site-header__inner').getBoundingClientRect();
      const controls = [...document.querySelectorAll('.site-header a, .site-header button, .home-hero__actions a, .site-footer__links a')];
      const clipped = controls.filter(node => node.getClientRects().length && node.clientWidth && node.scrollWidth > node.clientWidth + 2)
        .map(node => node.textContent.trim());
      return { lines: lines.length, headingFits: heading.right <= hero.right + 1, navFits: nav.right <= document.documentElement.clientWidth + 1, clipped };
    });
    expect(layout.headingFits, `${width}px hero`).toBe(true);
    expect(layout.navFits, `${width}px navigation`).toBe(true);
    expect(layout.clipped, `${width}px controls`).toEqual([]);
    expect(layout.lines, `${width}px headline lines`).toBeLessThanOrEqual(4);
  }
});

for (const width of [375, 1440]) {
  test(`local fonts swap without excessive layout shift at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      window.typographyShifts = [];
      const observer = new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.typographyShifts.push(entry.value);
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });
    });
    await page.route('**/fonts/*.woff2', async route => {
      await new Promise(resolve => setTimeout(resolve, 450));
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#home-title')).toBeVisible();
    await loadedFonts(page, [['#home-title', 'Asap Condensed', 600]]);
    const shifts = await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.typographyShifts.reduce((sum, value) => sum + value, 0);
    });
    expect(shifts).toBeLessThanOrEqual(0.1);
  });
}
