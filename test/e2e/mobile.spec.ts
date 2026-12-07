import { test, expect } from '@playwright/test';

for (const path of ['/', '/es/']) {
  test(`blueprint text stays inside its boxes ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const overflow = await page.locator('#office .bp-box').evaluateAll((boxes) => boxes.flatMap((g) => {
      const rect = (g.querySelector('rect') as SVGRectElement).getBBox();
      return [...g.querySelectorAll('text')].filter((t) => (t as SVGTextElement).getBBox().width > rect.width - 14).map((t) => t.textContent);
    }));
    expect(overflow).toEqual([]);
  });
}

test('on a phone the blueprint becomes a readable list', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/es/');
  await expect(page.locator('#office .bp svg')).toBeHidden();
  await expect(page.locator('#office .bp-list li')).toHaveCount(7);
});

test('on a phone before and after are stacked, not cut', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const before = await page.locator('#company .before').boundingBox();
  const after = await page.locator('#company .after').boundingBox();
  expect(after!.y).toBeGreaterThanOrEqual(before!.y + before!.height - 1);
  const clip = await page.locator('#company .after').evaluate((el) => getComputedStyle(el).clipPath);
  expect(clip).toBe('none');
});
