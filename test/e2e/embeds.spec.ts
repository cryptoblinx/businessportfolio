import { test, expect } from '@playwright/test';

test('nothing third-party loads on arrival', async ({ page }) => {
  const third: string[] = [];
  page.on('request', (r) => { if (/cal\.com|youtube|ytimg/.test(r.url())) third.push(r.url()); });
  await page.goto('/');
  await page.waitForTimeout(1500);
  expect(third.filter((u) => !u.includes('i.ytimg.com'))).toEqual([]);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('booking calendar mounts when the section comes near', async ({ page }) => {
  await page.route(/cal\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.__calLoaded = true;' }));
  await page.goto('/');
  await page.locator('#book').scrollIntoViewIfNeeded();
  await expect(page.locator('#book .cal-inline')).toHaveAttribute('data-mounted', 'true');
});

test('if cal.com is blocked the plain booking link still works', async ({ page }) => {
  await page.route(/cal\.com/, (r) => r.abort());
  await page.goto('/');
  await page.locator('#book').scrollIntoViewIfNeeded();
  const link = page.locator('#book a.fallback[href*="cal.com"]');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', 'https://cal.com/jose-zancudo-4ah9kh/assessment');
});

test('label links point to Vitamina Records', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#label .links a')).toHaveCount(4);
  await expect(page.locator('#label .links a').first()).toHaveAttribute('href', 'https://www.youtube.com/@Vitaminamiami');
  await expect(page.locator('#label')).toContainText('Vitamina Records');
});

test('the radio playlist loads only when pressed', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#label iframe')).toHaveCount(0);
  await page.locator('#label button.yt').click();
  await expect(page.locator('#label iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/videoseries\?list=PLGuaOCd9pDD3BH-BOP_DJVkZ6YjzUtAUq/);
});

test('linkedin is one click away from the booking section', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#book a[href="https://www.linkedin.com/in/josezancudo"]')).toBeVisible();
});
