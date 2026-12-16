// Check 5: frame rate with 4x CPU slowdown and 20,000 grains.
import { test, expect } from '@playwright/test';
import { openApp, startVoice } from './helpers.mjs';

async function measure(page, seconds) {
  return page.evaluate(async (seconds) => {
    let frames = 0, worst = 0, last = performance.now();
    const t0 = last;
    await new Promise((resolve) => {
      function tick(now) {
        frames++;
        worst = Math.max(worst, now - last);
        last = now;
        if (now - t0 < seconds * 1000) requestAnimationFrame(tick); else resolve();
      }
      requestAnimationFrame(tick);
    });
    return { fps: frames / ((performance.now() - t0) / 1000), worst, simMs: window.__sandsong.simMs, grains: window.__sandsong.grains, shake: window.__sandsong.shake };
  }, seconds);
}

test('at least 45 frames per second with 20,000 grains and 4x CPU slowdown', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU slowdown is a Chromium tool.');
  await openApp(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => window.__sandsong.setGrains(20000));
  await page.waitForTimeout(1500);
  const intro = await measure(page, 6);
  console.log('intro sweep (plate shaking):', JSON.stringify(intro));
  expect(intro.grains).toBe(20000);
  expect(intro.shake).toBeGreaterThan(0.5);
  expect(intro.fps).toBeGreaterThanOrEqual(45);

  // With the microphone running too (pitch detection every frame).
  await startVoice(page, 'live');
  await page.evaluate(() => window.__sandsong.setGrains(20000));
  await page.waitForTimeout(1500);
  const live = await measure(page, 8);
  console.log('live voice (fake microphone):', JSON.stringify(live));
  expect(live.fps).toBeGreaterThanOrEqual(45);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
});

test('grain count adjusts itself and stays between 20,000 and 50,000', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium only.');
  await openApp(page);
  await page.waitForTimeout(8000);
  const g = await page.evaluate(() => window.__sandsong.grains);
  console.log('grains after 8 seconds:', g);
  expect(g).toBeGreaterThanOrEqual(20000);
  expect(g).toBeLessThanOrEqual(50000);
});
