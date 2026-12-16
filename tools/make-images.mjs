// Makes the app icons and the 1200 x 630 link preview image, using the app's own sand renderer.
// Needs the local server running (npm run serve). Usage: npm run make-images
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
await page.goto('http://localhost:8123/sandsong/');
const out = await page.evaluate(async () => {
  const P = await import('./js/print.js');
  const L = await import('./js/looks.js');
  const { CONFIG } = await import('./js/config.js');
  const look = L.LOOKS[1]; // gold on deep blue
  const res = {};
  const fig = (idx, sign, extra = []) => [{ terms: [{ idx, sign, w: 1 }, ...extra], weight: 1 }];

  // Icons: just the plate figure, no text.
  function icon(size, pad) {
    const c = document.createElement('canvas');
    P.renderPrint(c, { size: 1024, look, shape: 'square', layers: fig(8, 1), caption: '', siteLabel: '', seed: 11 });
    const o = document.createElement('canvas');
    o.width = size; o.height = size;
    const x = o.getContext('2d');
    x.fillStyle = look.bg; x.fillRect(0, 0, size, size);
    const inset = 1024 * 0.05;
    x.drawImage(c, inset, inset, 1024 - 2 * inset, 1024 - 2 * inset, pad, pad, size - 2 * pad, size - 2 * pad);
    return o.toDataURL('image/png');
  }
  res['icons/icon-192.png'] = icon(192, 0);
  res['icons/icon-512.png'] = icon(512, 0);
  res['icons/maskable-512.png'] = icon(512, 52);
  res['icons/apple-touch-icon.png'] = icon(180, 0);

  // Link preview: a figure on the left, words on the right.
  const og = document.createElement('canvas');
  og.width = 1200; og.height = 630;
  const g = og.getContext('2d');
  g.fillStyle = look.bg; g.fillRect(0, 0, 1200, 630);
  const plate = document.createElement('canvas');
  P.renderPrint(plate, { size: 1200, look, shape: 'square', layers: fig(10, 1, [{ idx: 12, sign: 1, w: 0.3 }]), caption: '', siteLabel: '', seed: 3 });
  g.drawImage(plate, 60, 60, 1080, 1080, 30, 30, 570, 570);
  const font = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  g.fillStyle = look.ink;
  g.font = `700 76px ${font}`;
  g.fillText(CONFIG.name, 650, 230);
  g.fillStyle = '#ffffff';
  g.font = `600 44px ${font}`;
  g.fillText('See your voice.', 650, 300);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.font = `400 30px ${font}`;
  ['Sing, hum, or say a name.', 'Watch the sand find its shape.', 'Free. No app to install.'].forEach((t, i) => g.fillText(t, 650, 370 + i * 44));
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `400 24px ${font}`;
  g.fillText(CONFIG.siteLabel, 650, 580);
  res['og.png'] = og.toDataURL('image/png');
  return res;
});
for (const [name, url] of Object.entries(out)) {
  fs.writeFileSync(`docs/${name}`, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote docs/' + name);
}
await browser.close();
