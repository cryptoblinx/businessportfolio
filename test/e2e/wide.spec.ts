import { test, expect } from '@playwright/test';

// On wide screens every section should use its width: content spans most of the centred container.
for (const width of [1440, 1920, 2560]) {
  test(`sections fill the width at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const report = await page.evaluate(() => {
      const ids = ['what', 'office', 'company', 'models', 'games', 'label', 'book'];
      return ids.map((id) => {
        const sec = document.getElementById(id)!;
        const cs = getComputedStyle(sec);
        const inner = { left: sec.getBoundingClientRect().left + parseFloat(cs.paddingLeft), right: sec.getBoundingClientRect().right - parseFloat(cs.paddingRight) };
        let right = 0;
        // Text is measured by its glyphs, not its block box, so a short line in a wide block counts as short.
        for (const el of sec.querySelectorAll<HTMLElement>('h2, h3, p, li')) {
          const range = document.createRange(); range.selectNodeContents(el);
          const r = range.getBoundingClientRect();
          if (r.width > 0 && getComputedStyle(el).visibility !== 'hidden') right = Math.max(right, r.right);
        }
        for (const el of sec.querySelectorAll<HTMLElement>('svg, canvas:not(.fly):not(.calm), .frame, .curtain, .yt, .cal-inline, .pain, .dataset img, .out-canvas')) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) right = Math.max(right, r.right);
        }
        return { id, used: (right - inner.left) / (inner.right - inner.left), left: Math.round(inner.left) };
      });
    });
    for (const r of report) expect(r.used, `${r.id} at ${width}`).toBeGreaterThan(0.85);
    // left edges line up across sections
    expect(new Set(report.map((r) => r.left)).size).toBe(1);
  });
}
