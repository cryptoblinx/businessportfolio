import { test, expect } from '@playwright/test';

test('no game loads until play is pressed', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#games iframe')).toHaveCount(0);
  await page.locator('#games .play').click();
  await expect(page.locator('#games iframe')).toHaveAttribute('src', '/games/wizard-cat-cafe/index.html');
});

test('switching tab then play loads that game', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Dominó' }).click();
  await expect(page.locator('#games iframe')).toHaveCount(0);
  await page.locator('#games .play').click();
  await expect(page.locator('#games iframe')).toHaveAttribute('src', '/games/domino/index.html');
});

test('every bundled game page is served', async ({ request }) => {
  for (const g of ['wizard-cat-cafe', 'domino', 'truco', 'caida']) {
    const r = await request.get(`/games/${g}/index.html`);
    expect(r.status(), g).toBe(200);
    expect(await r.text(), g).not.toContain('node_modules');
  }
});

test('on a phone, play asks for fullscreen', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 740 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => { (Element.prototype as any).requestFullscreen = function () { (window as any).__fs = true; return Promise.resolve(); }; });
  await p.goto('/');
  await p.locator('#games .play').click();
  await expect.poll(() => p.evaluate(() => (window as any).__fs === true)).toBe(true);
  await ctx.close();
});


test('without the fullscreen API (iPhone) the game fills the screen and can be closed', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 740 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => { (Element.prototype as any).requestFullscreen = undefined; });
  await p.goto('/');
  await p.locator('#games .play').click();
  const box = await p.locator('#games .stage').boundingBox();
  expect(box).toEqual({ x: 0, y: 0, width: 375, height: 740 });
  await p.locator('#games .close').click();
  await expect(p.locator('#games iframe')).toHaveCount(0);
  await ctx.close();
});

test('domino ships the same start screen style as truco and caida', async ({ request }) => {
  const html = await (await request.get('/games/domino/index.html')).text();
  expect(html).toContain('class="card card-start"');
  expect(html).not.toContain('start-m3.css');
});

test('there is no video edit tab', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('tab')).toHaveText(['Wizard Cat Cafe', 'Dominó', 'Truco', 'Caída']);
});
