import { expect } from '@playwright/test';

export const viewports = [320, 375, 425, 768, 1024, 1280, 1440, 1920];

export async function expectUnobstructedAnchor(page, id) {
  const target = page.locator(`#${id}`);
  await expect(target).toBeFocused();
  await expect.poll(() => target.evaluate(node => {
    const top = node.getBoundingClientRect().top;
    const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
    return top >= headerBottom - 1 && top < window.innerHeight;
  })).toBe(true);
}
