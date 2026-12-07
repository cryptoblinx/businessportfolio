import { test, expect } from '@playwright/test';

test('dataset shows the eight character sheet views', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#models .dataset img')).toHaveCount(8);
});

test('reduced motion shows the finished result', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto('/');
  await p.locator('#models').scrollIntoViewIfNeeded();
  await expect(p.locator('#models .out-label')).toHaveText('character consistency');
  await ctx.close();
});

test('training runs when the section is on screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('#models').scrollIntoViewIfNeeded();
  const first = await page.locator('#models .steps').textContent();
  await expect(page.locator('#models .steps')).not.toHaveText(first ?? '', { timeout: 6000 });
  await expect(page.locator('#models .steps')).not.toHaveText('');
});
