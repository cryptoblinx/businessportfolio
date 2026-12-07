import { test, expect } from '@playwright/test';

test('what-i-do section states the offer', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#what h2')).toContainText('Team of one');
  await expect(page.locator('#what p')).toHaveCount(3);
});

test('office blueprint has the seven boxes, in order', async ({ page }) => {
  await page.goto('/');
  const titles = await page.locator('#office .bp-box .bp-title').allTextContents();
  expect(titles).toEqual(['Triggers', 'Task queue', 'Agents', 'Model gateway', 'Second brain', 'Human approval', 'Time + cost']);
});

test('day log marks what needed me', async ({ page }) => {
  await page.goto('/');
  await page.locator('#office .day').scrollIntoViewIfNeeded();
  await expect(page.locator('#office .day-row')).toHaveCount(7);
  await expect(page.locator('#office .day-row.you')).toHaveCount(1);
  await expect(page.locator('#office .day-row.you')).toContainText('needed me');
});

test('office shows only figures that have a real value', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#office .figure')).toHaveCount(0);
  await expect(page.locator('#office')).not.toContainText('—');
});

test('blueprint arrows are still with reduced motion', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto('/');
  const anim = await p.locator('#office .flow').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe('none');
  await ctx.close();
});
