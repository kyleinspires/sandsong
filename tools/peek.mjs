// Quick look: open the app in a phone-sized browser and save screenshots over time.
// Usage: node tools/peek.mjs [outdir] [browser]
import { chromium, webkit, devices } from '@playwright/test';
import fs from 'node:fs';

const out = process.argv[2] || '.tmp/peek';
const which = process.argv[3] || 'chromium';
fs.mkdirSync(out, { recursive: true });
const engine = which === 'webkit' ? webkit : chromium;
const browser = await engine.launch();
const ctx = await browser.newContext({ ...(which === 'webkit' ? devices['iPhone 14'] : devices['Pixel 7']) });
const page = await ctx.newPage();
page.on('console', (m) => console.log('console', m.type(), m.text()));
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:8123/sandsong/');
for (const t of [300, 1000, 2000, 4000]) {
  await page.waitForTimeout(t === 300 ? 300 : t - [300, 1000, 2000, 4000][[300, 1000, 2000, 4000].indexOf(t) - 1]);
  await page.screenshot({ path: `${out}/t${t}.png` });
  console.log(t, await page.evaluate(() => ({ o: window.__sandsong?.order(), fps: window.__sandsong?.fps, g: window.__sandsong?.grains, r: window.__sandsong?.renderer, k: window.__sandsong?.figureKey })));
}
await browser.close();
