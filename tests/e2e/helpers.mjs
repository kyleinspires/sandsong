// Shared test helpers.
import { expect } from '@playwright/test';

// Replaces the microphone with a sound file played inside the page.
// Works the same in Chromium and WebKit. Call before page.goto.
export async function fakeMic(page, { url = null, deny = false } = {}) {
  await page.addInitScript(({ url, deny }) => {
    window.__fakeMic = { url, deny };
    let md = navigator.mediaDevices;
    if (!md) {
      // Some test browsers (WebKit on Windows) have no media devices at all.
      md = {};
      Object.defineProperty(navigator, 'mediaDevices', { value: md, configurable: true });
    }
    md.getUserMedia = async () => {
      if (window.__fakeMic.deny) throw new DOMException('Permission denied', 'NotAllowedError');
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      try { await ctx.resume(); } catch (e) { /* ignore */ }
      const dest = ctx.createMediaStreamDestination();
      const gain = ctx.createGain();
      gain.connect(dest);
      window.__fakeMic.ctx = ctx;
      window.__fakeMic.play = async (u, loop = true) => {
        const data = await (await fetch(u)).arrayBuffer();
        const buf = await ctx.decodeAudioData(data);
        if (window.__fakeMic.src) { try { window.__fakeMic.src.stop(); } catch (e) { /* ignore */ } }
        const s = ctx.createBufferSource();
        s.buffer = buf; s.loop = loop; s.connect(gain); s.start();
        window.__fakeMic.src = s;
        window.__fakeMic.startedAt = performance.now();
      };
      window.__fakeMic.stop = () => { if (window.__fakeMic.src) { try { window.__fakeMic.src.stop(); } catch (e) { /* ignore */ } } };
      if (window.__fakeMic.url) await window.__fakeMic.play(window.__fakeMic.url);
      return dest.stream;
    };
  }, { url, deny });
}

export const audioUrl = (name) => `http://localhost:8123/test-audio/${name}`;

export function watchErrors(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export async function openApp(page) {
  await page.goto('./');
  await page.waitForFunction(() => !!window.__sandsong);
}

export async function startVoice(page, mode = 'live') {
  if (mode !== 'live') await page.getByRole('button', { name: mode === 'name' ? 'Name Print' : 'Duet', exact: true }).click();
  await page.getByRole('button', { name: 'Use my voice' }).click();
  await expect.poll(() => page.evaluate(() => window.__sandsong.mode)).toBe(mode);
}

export async function plateShot(page, file) {
  await page.locator('#plate').screenshot({ path: file });
}

// Playwright's WebKit build for Windows ships without Web Audio, so voice tests cannot run there.
export async function hasWebAudio(page) {
  return page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
}
