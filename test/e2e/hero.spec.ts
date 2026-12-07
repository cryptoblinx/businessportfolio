import { test, expect } from '@playwright/test';

test('hero renders canvas, name and headline', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#hero canvas')).toBeVisible();
  await expect(page.locator('#hero .hero-headline')).toContainText('Every business works differently');
});

test('reduced motion shows ordered static brain', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto('/');
  await expect(p.locator('#hero')).toHaveAttribute('data-state', 'static-ordered', { timeout: 10_000 });
  await ctx.close();
});

test('no webgl falls back to image', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error test stub
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (String(type).startsWith('webgl')) return null;
      // @ts-expect-error passthrough
      return orig.call(this, type, ...rest);
    };
  });
  await page.goto('/');
  await expect(page.locator('#hero')).toHaveAttribute('data-state', 'fallback', { timeout: 10_000 });
  await expect(page.locator('#hero img.fallback')).toBeVisible();
});

test('labels never cover the name or headline at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?debug');
  await page.waitForFunction(() => (window as any).__hero, null, { timeout: 15_000 });
  for (const p of [0, 0.2, 0.9, 1]) {
    await page.evaluate((v) => (window as any).__hero.setProgress(v), p);
    await page.waitForTimeout(250);
    const overlaps = await page.evaluate(() => {
      const t = document.querySelector('.hero-text')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('#hero .lab')].filter((l) => {
        if (Number(getComputedStyle(l).opacity) < 0.05) return false;
        const r = l.getBoundingClientRect();
        return r.right > t.left && r.left < t.right && r.bottom > t.top && r.top < t.bottom;
      }).length;
    });
    expect(overlaps, `progress ${p}`).toBe(0);
  }
});

test('complaint bubbles fit inside a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/?debug');
  await page.waitForFunction(() => (window as any).__hero, null, { timeout: 15_000 });
  await page.evaluate(() => (window as any).__hero.setProgress(0));
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#hero .msg')!).opacity) > 0.9, null, { timeout: 10_000 });
  const r = await page.locator('#hero .msg').boundingBox();
  expect(r!.x).toBeGreaterThanOrEqual(0);
  expect(r!.x + r!.width).toBeLessThanOrEqual(320);
});

test('if the 3D code fails to download, the still image shows', async ({ page }) => {
  await page.route(/BrainScene.*\.js/, (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('#hero')).toHaveAttribute('data-state', 'fallback', { timeout: 10_000 });
});
