// Check 9: the live published address passes check 1.
import { test, expect } from '@playwright/test';

test('live site: loads clean and a figure forms within two seconds, no taps', async ({ page }, info) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto('./');
  await page.waitForFunction(() => !!window.__sandsong);
  await page.waitForTimeout(Math.max(0, 2000 - (Date.now() - t0)));
  const order = await page.evaluate(() => window.__sandsong.order());
  await page.screenshot({ path: `test-shots/live-site-${info.project.name}.png` });
  console.log(`${info.project.name}: near-line share at 2 s ${order.toFixed(2)}, loaded from ${page.url()}`);
  expect(order).toBeGreaterThan(0.6);
  await page.waitForTimeout(1500);
  expect(errors, errors.join('\n')).toEqual([]);
});
