// Check 4: screenshots of at least six different figures, saved to test-shots.
import { test, expect } from '@playwright/test';
import { openApp, plateShot } from './helpers.mjs';

test('different figures from seven notes', async ({ page, browserName }) => {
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

});

test('round and hexagon plates, and every sand color', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'One set of screenshots is enough.');
  await openApp(page);
  await page.getByRole('button', { name: 'Tone', exact: true }).click();
  await page.getByRole('button', { name: /^Plate:/ }).click();
  for (const [label, id] of [['Round', 'round'], ['Hexagon', 'hex']]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    expect(await page.evaluate(() => window.__sandsong.shape)).toBe(id);
    const keys = new Set();
    for (const f of [131, 392, 880]) {
      await page.evaluate((f) => window.__sandsong.setToneFreq(f), f);
      await page.waitForTimeout(3200);
      keys.add(await page.evaluate(() => window.__sandsong.figureKey));
      await plateShot(page, `test-shots/figure-${id}-${f}hz.png`);
    }
    expect(keys.size).toBe(3);
  }
  await page.getByRole('button', { name: 'Square', exact: true }).click();
  await page.evaluate(() => window.__sandsong.setToneFreq(262));
  await page.waitForTimeout(3200);
  await page.getByRole('button', { name: /^Color:/ }).click();
  const colors = await page.locator('#tray-look .pick').evaluateAll((els) => els.map((e) => e.dataset.id));
  expect(colors.length).toBeGreaterThanOrEqual(14);
  for (const id of colors) {
    await page.locator(`#tray-look .pick[data-id="${id}"]`).click();
    expect(await page.evaluate(() => window.__sandsong.look)).toBe(id);
    await page.waitForTimeout(120);
    await plateShot(page, `test-shots/look-${id}.jpg`);
  }
});
