// Check 1: loads with no console errors, and a figure forms within two seconds with no taps.
import { test, expect } from '@playwright/test';
import { watchErrors, openApp } from './helpers.mjs';

test('loads clean and a figure forms within two seconds, no taps', async ({ page }, info) => {
  const errors = watchErrors(page);
  const outside = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:8123/') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) outside.push(r.url()); });
  const t0 = Date.now();
  await page.goto('./');
  await page.waitForFunction(() => !!window.__sandsong);
  const startOrder = await page.evaluate(() => window.__sandsong.order());
  await page.waitForTimeout(Math.max(0, 2000 - (Date.now() - t0)));
  const order = await page.evaluate(() => window.__sandsong.order());
  const info2 = await page.evaluate(() => ({ r: window.__sandsong.renderer, g: window.__sandsong.grains }));
  await page.screenshot({ path: `test-shots/first-2-seconds-${info.project.name}.png` });
  console.log(`${info.project.name}: renderer ${info2.r}, grains ${info2.g}, near-line share at start ${startOrder.toFixed(2)}, at 2 s ${order.toFixed(2)}`);
  expect(order, 'most sand should sit on the still lines by 2 seconds').toBeGreaterThan(0.6);
  await expect(page.getByRole('button', { name: 'Use my voice' })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors, errors.join('\n')).toEqual([]);
  expect(outside, 'no requests to other websites').toEqual([]);
});

test('about page loads and says the right things', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./about.html');
  const text = await page.textContent('body');
  expect(text).toContain('simulation based on the physics of vibrating plates');
  expect(text).toContain('never uploaded');
  expect(text).toContain('kyleinspires@proton.me');
  expect(text).toContain('KYLE INSPIRES LLC');
  expect(errors).toEqual([]);
});
