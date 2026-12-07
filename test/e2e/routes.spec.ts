import { test, expect } from '@playwright/test';

test('english home', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Jose');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Zancudo');
});

test('spanish home keeps anchor on switch', async ({ page }) => {
  await page.goto('/#office');
  await page.getByRole('link', { name: 'ES' }).click();
  await expect(page).toHaveURL(/\/es\/#office$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
});

test('deep link lands on its section after the hero pins', async ({ page }) => {
  await page.goto('/#office');
  await page.reload();
  await page.waitForFunction(() => document.getElementById('hero')?.dataset.state === 'live', null, { timeout: 15_000 });
  await page.waitForTimeout(400);
  const top = await page.locator('#office').evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(top)).toBeLessThan(80);
});

test('scrolling before the 3D starts does not make the page jump', async ({ page }) => {
  await page.goto('/');
  const y = await page.evaluate(() => { const t = document.getElementById('what')!.getBoundingClientRect().top + scrollY; scrollTo(0, t); return t; });
  await page.waitForFunction(() => document.getElementById('hero')?.dataset.state === 'live', null, { timeout: 15_000 });
  await page.waitForTimeout(300);
  const top = await page.locator('#what').evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(top), `scrolled to ${y}`).toBeLessThan(80);
});

test('github button sits next to the language switch', async ({ page }) => {
  for (const path of ['/', '/es/']) {
    await page.goto(path);
    const gh = page.locator('nav.lang a[href="https://github.com/cryptoblinx"]');
    await expect(gh).toBeVisible();
    await expect(gh).toHaveAccessibleName(/GitHub/);
    await expect(gh).toHaveAttribute('target', '_blank');
  }
});
