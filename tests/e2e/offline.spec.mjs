// Check 8: first load under 1 MB, and the site works offline after one visit.
import { test, expect } from '@playwright/test';

test('first load is under 1 MB', async ({ browser }) => {
  const ctx = await browser.newContext();
  let bytes = 0;
  const files = [];
  ctx.on('response', async (r) => {
    try {
      const b = await r.body();
      bytes += b.length;
      files.push(`${r.url().split('/sandsong/')[1] || r.url()} ${b.length}`);
    } catch (e) { /* redirects have no body */ }
  });
  const page = await ctx.newPage();
  await page.goto('./');
  await page.waitForTimeout(4000); // includes the offline copy saved in the background
  console.log(`first load: ${(bytes / 1024).toFixed(0)} KB over ${files.length} files`);
  expect(bytes).toBeLessThan(1000000);
  await ctx.close();
});

test('works offline after one visit', async ({ page, context, browserName }) => {
  await page.goto('./');
  const ok = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    await navigator.serviceWorker.ready;
    return true;
  });
  test.skip(!ok, `${browserName} test build has no service workers`);
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => !!window.__sandsong);
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__sandsong.order())).toBeGreaterThan(0.5);
  await page.goto('./about.html');
  await expect(page.locator('h1')).toContainText('About');
  await context.setOffline(false);
});
