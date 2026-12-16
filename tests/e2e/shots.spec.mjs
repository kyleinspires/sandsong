// Check 4: screenshots of at least six different figures, saved to test-shots.
import { test, expect } from '@playwright/test';
import { openApp, plateShot } from './helpers.mjs';

test('six different figures from six notes, plus round plate and looks', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'One set of screenshots is enough.');
  await openApp(page);
  await page.getByRole('button', { name: 'Tone', exact: true }).click();
  const notes = [98, 147, 220, 330, 494, 740, 1047];
  const keys = [];
  for (const f of notes) {
    await page.evaluate((f) => window.__sandsong.setToneFreq(f), f);
    await page.waitForTimeout(3200);
    keys.push(await page.evaluate(() => window.__sandsong.figureKey));
    await plateShot(page, `test-shots/figure-square-${f}hz.png`);
  }
  console.log('figures:', keys.join(' '));
  expect(new Set(keys).size).toBe(notes.length);

  await page.getByRole('button', { name: /^Plate:/ }).click();
  for (const f of [131, 392, 880]) {
    await page.evaluate((f) => window.__sandsong.setToneFreq(f), f);
    await page.waitForTimeout(3200);
    await plateShot(page, `test-shots/figure-round-${f}hz.png`);
  }
  await page.getByRole('button', { name: /^Plate:/ }).click();
  await page.getByRole('button', { name: /^Look:/ }).click();
  await page.evaluate(() => window.__sandsong.setToneFreq(262));
  await page.waitForTimeout(3200);
  await plateShot(page, 'test-shots/look-gold-262hz.png');
  await page.getByRole('button', { name: /^Look:/ }).click();
  await page.waitForTimeout(500);
  await plateShot(page, 'test-shots/look-white-262hz.png');
});
