// Check 7: Tone, Save picture, print quality, Record clip (or its fallback), microphone refused.
import { test, expect } from '@playwright/test';
import { fakeMic, openApp, watchErrors } from './helpers.mjs';
import fs from 'node:fs';

test('Tone mode: keys and slider change the figure, no microphone needed', async ({ page }) => {
  const errors = watchErrors(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Tone', exact: true }).click();
  await expect(page.getByLabel('Slide to change the note')).toBeVisible();
  await page.getByRole('button', { name: 'Play C3' }).click();
  await page.waitForTimeout(600);
  const k1 = await page.evaluate(() => window.__sandsong.figureKey);
  await page.getByRole('button', { name: 'Higher' }).click();
  await page.getByRole('button', { name: 'Higher' }).click();
  await page.getByRole('button', { name: 'Play A5' }).click();
  await page.waitForTimeout(600);
  const k2 = await page.evaluate(() => window.__sandsong.figureKey);
  expect(k2).not.toBe(k1);
  await page.getByLabel('Slide to change the note').fill('100');
  await page.waitForTimeout(600);
  const k3 = await page.evaluate(() => window.__sandsong.figureKey);
  expect(k3).not.toBe(k2);
  await expect(page.locator('#status')).toContainText('Hz');
  expect(errors).toEqual([]);
});

test('Save picture gives a 1080 picture, and print quality gives 4096', async ({ page }, info) => {
  const errors = watchErrors(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Tone', exact: true }).click();
  await page.getByRole('button', { name: 'Play E3' }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Save picture' }).click();
  await expect(page.getByRole('heading', { name: 'Your picture' })).toBeVisible();
  const size = await page.evaluate(() => [window.__sandsong.lastPrintCanvas.width, window.__sandsong.lastPrintCanvas.height]);
  expect(size).toEqual([1080, 1080]);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save to this device' }).click();
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/\.png$/);
  const p1 = `test-shots/saved-picture-${info.project.name}.png`;
  await d.saveAs(p1);
  await page.getByRole('button', { name: 'Save print quality (4096 pixels)' }).click();
  await expect(page.getByRole('heading', { name: 'Print quality picture (4096 pixels)' })).toBeVisible({ timeout: 60000 });
  const dlHQ = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save to this device' }).click();
  const hq = await dlHQ;
  const p2 = `.tmp/hq-${info.project.name}.png`;
  await hq.saveAs(p2);
  const buf = fs.readFileSync(p2);
  expect(buf.readUInt32BE(16)).toBe(4096); // PNG width
  expect(buf.readUInt32BE(20)).toBe(4096); // PNG height
  expect(errors).toEqual([]);
});

test('Record clip makes a 6 second video, or falls back to a picture', async ({ page, browserName }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Tone', exact: true }).click();
  await page.getByRole('button', { name: 'Play G3' }).click();
  const supported = await page.evaluate(() => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream);
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Record clip' }).click();
  if (supported) {
    await expect(page.getByRole('heading', { name: 'Your clip' })).toBeVisible({ timeout: 15000 });
    const secs = (Date.now() - t0) / 1000;
    const clip = await page.evaluate(() => window.__sandsong.lastClip);
    console.log(`${browserName}: clip ${clip.type}, ${clip.size} bytes, took ${secs.toFixed(1)} s`);
    expect(clip.size).toBeGreaterThan(20000);
    expect(secs).toBeGreaterThan(5.5);
    await expect(page.locator('#sheet-media video')).toHaveCount(1);
  } else {
    await expect(page.getByRole('status')).toContainText('picture instead');
    await expect(page.getByRole('heading', { name: 'Your picture' })).toBeVisible();
    console.log(`${browserName}: no video recording here, fell back to a picture`);
  }
});

test('Refusing the microphone leads to Tone mode with a friendly message', async ({ page }) => {
  const errors = watchErrors(page);
  await fakeMic(page, { deny: true });
  await openApp(page);
  await page.getByRole('button', { name: 'Use my voice' }).click();
  await expect.poll(() => page.evaluate(() => window.__sandsong.mode)).toBe('tone');
  await expect(page.locator('#toast')).toContainText('Tone mode');
  await expect(page.getByLabel('Slide to change the note')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Mic modes explain the microphone before asking', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Name Print', exact: true }).click();
  await expect(page.locator('.why')).toBeVisible();
  await expect(page.locator('.why')).toContainText('never leaves your device');
  await expect(page.getByRole('button', { name: 'Use my voice' })).toBeVisible();
});
