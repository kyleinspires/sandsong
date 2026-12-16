// Check 6 and part of 7: Name Print and Duet.
import { test, expect } from '@playwright/test';
import { fakeMic, audioUrl, openApp, startVoice, watchErrors, hasWebAudio } from './helpers.mjs';
import fs from 'node:fs';

async function savePrint(page, file) {
  const url = await page.evaluate(() => window.__sandsong.lastPrintCanvas.toDataURL('image/png'));
  fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}

async function recordTake(page, buttonName, voiceFile) {
  await page.evaluate((u) => window.__fakeMic.play(u, false), audioUrl(voiceFile));
  await page.getByRole('button', { name: buttonName }).click();
  await expect.poll(() => page.evaluate(() => window.__sandsong.taking)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__sandsong.taking), { timeout: 10000 }).toBe(false);
}

test('Name Print: captioned square picture, and two voices saying the same word differ', async ({ page }) => {
  const errors = watchErrors(page);
  await fakeMic(page, {});
  await openApp(page);
  test.skip(!(await hasWebAudio(page)), 'This test browser has no Web Audio (Playwright WebKit on Windows).');
  await startVoice(page, 'name');
  await page.getByLabel('Name or short phrase').fill('Maya');

  await recordTake(page, 'Record and say it', 'voice-a.wav');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Name Print' })).toBeVisible();
  const a = await page.evaluate(() => ({ w: window.__sandsong.lastPrintCanvas.width, h: window.__sandsong.lastPrintCanvas.height, info: window.__sandsong.lastPrintInfo }));
  await savePrint(page, 'test-shots/name-print-maya-voice-a.png');
  await page.evaluate(() => { window.__printA = window.__sandsong.lastPrintCanvas; });
  await page.getByRole('button', { name: 'Close' }).click();

  await recordTake(page, 'Record and say it', 'voice-b.wav');
  await expect(page.getByRole('dialog')).toBeVisible();
  const b = await page.evaluate(() => ({ w: window.__sandsong.lastPrintCanvas.width, h: window.__sandsong.lastPrintCanvas.height, info: window.__sandsong.lastPrintInfo }));
  await savePrint(page, 'test-shots/name-print-maya-voice-b.png');

  console.log('voice A layers:', a.info.layers.join(' | '));
  console.log('voice B layers:', b.info.layers.join(' | '));
  expect(a.w).toBe(1080); expect(a.h).toBe(1080);
  expect(b.w).toBe(1080); expect(b.h).toBe(1080);
  expect(a.info.caption).toBe('Maya');
  expect(b.info.caption).toBe('Maya');
  expect(a.info.layers.join()).not.toBe(b.info.layers.join());

  // Compare the plate area of the two pictures, pixel by pixel, at low resolution.
  const diff = await page.evaluate(() => {
    const small = (c) => { const s = document.createElement('canvas'); s.width = 96; s.height = 96; const x = s.getContext('2d'); x.drawImage(c, 108, 49, 864, 864, 0, 0, 96, 96); return x.getImageData(0, 0, 96, 96).data; };
    const p = small(window.__printA), q = small(window.__sandsong.lastPrintCanvas);
    let d = 0; for (let i = 0; i < p.length; i += 4) d += Math.abs(p[i] - q[i]);
    return d / (p.length / 4);
  });
  console.log('average brightness difference between the two prints:', diff.toFixed(1));
  expect(diff).toBeGreaterThan(8);

  // Saving works.
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save to this device' }).click();
  expect((await dl).suggestedFilename()).toMatch(/^maya-sandsong\.png$/);
  expect(errors).toEqual([]);
});

test('Duet: two voices overlay in two colors', async ({ page }) => {
  const errors = watchErrors(page);
  await fakeMic(page, {});
  await openApp(page);
  test.skip(!(await hasWebAudio(page)), 'This test browser has no Web Audio (Playwright WebKit on Windows).');
  await startVoice(page, 'duet');
  await page.getByLabel('First voice').fill('Sam');
  await page.getByLabel('Second voice').fill('Ana');
  await recordTake(page, 'Record first voice', 'voice-a.wav');
  await expect(page.getByRole('button', { name: 'Record second voice' })).toBeVisible();
  await recordTake(page, 'Record second voice', 'voice-b.wav');
  await expect(page.getByRole('heading', { name: 'Your Duet print' })).toBeVisible();
  const info = await page.evaluate(() => window.__sandsong.lastPrintInfo);
  expect(info.kind).toBe('duet');
  expect(info.caption).toBe('Sam + Ana');
  await savePrint(page, 'test-shots/duet-sam-ana.png');
  // Two sand colors: count bright pixels close to each color.
  const colors = await page.evaluate(() => {
    const c = window.__sandsong.lastPrintCanvas;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let first = 0, second = 0;
    for (let i = 0; i < d.length; i += 16) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r + g + b < 200) continue;
      if (r > b + 40) second++;          // warm second color
      else if (b >= r - 10) first++;      // silver first color
    }
    return { first, second };
  });
  console.log('duet colors (silver, warm):', JSON.stringify(colors));
  expect(colors.first).toBeGreaterThan(500);
  expect(colors.second).toBeGreaterThan(500);
  expect(errors).toEqual([]);
});
