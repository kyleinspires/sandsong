// Check 3: fake microphone audio. The figure changes when the tone changes and holds during silence.
import { test, expect } from '@playwright/test';
import { fakeMic, audioUrl, openApp, startVoice, watchErrors, hasWebAudio } from './helpers.mjs';

async function timeline(page, seconds) {
  return page.evaluate(async (seconds) => {
    const out = [];
    const t0 = performance.now();
    while (performance.now() - t0 < seconds * 1000) {
      const s = window.__sandsong;
      out.push({ t: (performance.now() - t0) / 1000, key: s.figureKey, shake: s.shake, freq: s.lastFreq });
      await new Promise((r) => setTimeout(r, 100));
    }
    return out;
  }, seconds);
}

// Uses the browser's own fake microphone fed from tests/audio/tone-sequence.wav (Chromium only).
test('real fake-microphone file: figure follows the tone and holds in silence', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'This browser has no file-based fake microphone; the next test covers it.');
  const errors = watchErrors(page);
  await openApp(page);
  await startVoice(page, 'live');
  const tl = await timeline(page, 12);
  checkTimeline(tl);
  expect(errors).toEqual([]);
});

// Same check in every browser, with the tone file played into a stand-in microphone.
test('stand-in microphone: figure follows the tone and holds in silence', async ({ page }) => {
  const errors = watchErrors(page);
  await fakeMic(page, { url: audioUrl('tone-sequence.wav') });
  await openApp(page);
  test.skip(!(await hasWebAudio(page)), 'This test browser has no Web Audio (Playwright WebKit on Windows).');
  await startVoice(page, 'live');
  const tl = await timeline(page, 12);
  checkTimeline(tl);
  expect(errors).toEqual([]);
});

function checkTimeline(tl) {
  const voicedKeys = new Set(tl.filter((p) => p.shake > 0.2).map((p) => p.key));
  const freqs = [...new Set(tl.filter((p) => p.freq > 0).map((p) => Math.round(p.freq / 10) * 10))];
  console.log('figures seen:', [...voicedKeys].join(' '), ' pitches seen:', freqs.join(', '));
  expect(voicedKeys.size, 'figure should change when the tone changes').toBeGreaterThanOrEqual(2);
  // Find silent stretches: the plate stops shaking and the figure must not change.
  let held = 0;
  for (let i = 1; i < tl.length; i++) {
    if (tl[i].shake < 0.05 && tl[i - 1].shake < 0.05) {
      expect(tl[i].key, 'figure must hold during silence').toBe(tl[i - 1].key);
      held++;
    }
  }
  expect(held, 'there should be silent stretches where the sand settles').toBeGreaterThan(8);
}

test('room noise alone does nothing', async ({ page }) => {
  await fakeMic(page, { url: audioUrl('room-noise.wav') });
  await openApp(page);
  test.skip(!(await hasWebAudio(page)), 'This test browser has no Web Audio (Playwright WebKit on Windows).');
  await startVoice(page, 'live');
  const key0 = await page.evaluate(() => window.__sandsong.figureKey);
  await page.waitForTimeout(2500);
  const s = await page.evaluate(() => ({ key: window.__sandsong.figureKey, shake: window.__sandsong.shake }));
  expect(s.shake).toBeLessThan(0.05);
  expect(s.key).toBe(key0);
});
