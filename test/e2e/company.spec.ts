import { test, expect } from '@playwright/test';

test('complaint cards flip with the keyboard and show the fix', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('#company .pain').first();
  await card.scrollIntoViewIfNeeded();
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toContainText('never takes a day off');
});

test('before and after sit half and half, with no slider', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('#company input[type=range]')).toHaveCount(0);
  const b = await page.locator('#company .before').boundingBox();
  const a = await page.locator('#company .after').boundingBox();
  expect(Math.abs(b!.width - a!.width)).toBeLessThan(2);
  expect(a!.x).toBeGreaterThanOrEqual(b!.x + b!.width - 1);
});

test('four complaints come back from the hero', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#company .pain')).toHaveCount(4);
});
