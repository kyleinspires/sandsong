// Renders every figure in the shape tables as a contact sheet, to judge them by eye.
// Usage: node tools/gallery.mjs [square|round] [out.png]
import { chromium } from '@playwright/test';
const shape = process.argv[2] || 'square';
const out = process.argv[3] || `.tmp/gallery-${shape}.png`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:8123/sandsong/about.html').catch(() => {});
await page.goto('http://localhost:8123/sandsong/');
const url = await page.evaluate(async (shape) => {
  const P = await import('./js/print.js');
  const M = await import('./js/modes.js');
  const L = await import('./js/looks.js');
  const n = M.modeCount(shape);
  const T = 150;
  const sheet = document.createElement('canvas');
  const cols = 12;
  sheet.width = cols * T; sheet.height = Math.ceil((n * 2) / cols) * T;
  const sc = sheet.getContext('2d');
  sc.fillStyle = '#000'; sc.fillRect(0, 0, sheet.width, sheet.height);
  let k = 0;
  for (let i = 0; i < n; i++) for (const sign of [1, -1]) {
    const c = document.createElement('canvas');
    P.renderPrint(c, { size: 300, look: L.LOOKS[0], shape, layers: [{ terms: [{ idx: i, sign, w: 1 }], weight: 1 }], caption: '', siteLabel: '', seed: 5 });
    sc.drawImage(c, (k % cols) * T, Math.floor(k / cols) * T, T, T);
    sc.fillStyle = '#ff0'; sc.font = '14px sans-serif'; sc.fillText(i + (sign > 0 ? '+' : '-'), (k % cols) * T + 4, Math.floor(k / cols) * T + 14);
    k++;
  }
  return sheet.toDataURL('image/png');
}, shape);
const fs = await import('node:fs');
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log('wrote', out);
await browser.close();
