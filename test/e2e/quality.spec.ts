import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WIDTHS = [320, 768, 1440, 1920];

for (const path of ['/', '/es/']) {
  for (const width of WIDTHS) {
    test(`no horizontal overflow ${path} @${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.waitForTimeout(800);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `var/screens/${path === '/' ? 'en' : 'es'}-${width}.png` });
    });
  }

  test(`no serious accessibility violations ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(800);
    const r = await new AxeBuilder({ page }).analyze();
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);
    expect(bad).toEqual([]);
  });
}

test('hreflang alternates are declared', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('link[rel=alternate][hreflang=en]')).toHaveAttribute('href', 'https://josezancudo.com/');
  await expect(page.locator('link[rel=alternate][hreflang=es]')).toHaveAttribute('href', 'https://josezancudo.com/es/');
});

test('spanish page uses spanish copy', async ({ page }) => {
  await page.goto('/es/');
  await expect(page.locator('.hero-headline')).toContainText('Cada negocio funciona distinto');
  await expect(page).toHaveTitle(/agentes de IA/);
});
