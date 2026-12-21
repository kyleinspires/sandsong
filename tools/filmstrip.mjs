// Shows how the sand moves when the note changes: one row of close-together frames per change.
// Needs the local server (npm run serve). Usage: node tools/filmstrip.mjs [square|round|hex] [look] [out.png]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [shape = 'square', look = 'silver', out = `.tmp/film-${shape}-${look}.png`] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:8123/sandsong/');
const url = await page.evaluate(async ([shape, lookId]) => {
  const [{ Sand }, { Renderer }, { FigureTracker, figureFor }, { compileField }, { lookById }] = await Promise.all(
    ['sand', 'render', 'mapper', 'modes', 'looks'].map((m) => import(`./js/${m}.js`)));
  const T = 380, times = [0, 0.15, 0.3, 0.5, 0.8, 1.2, 2.2], notes = [220, 330, 520];
  const sheet = document.createElement('canvas');
  sheet.width = T * times.length; sheet.height = T * (notes.length - 1);
  const g = sheet.getContext('2d');
  const r = new Renderer(document.createElement('canvas'));
  r.setLook(lookById(lookId)); r.setShape(shape); r.resize(T, 1);
  const sand = new Sand(); sand.pour(shape);
  const tracker = new FigureTracker(shape);
  const run = (f, seconds) => {
    for (let k = 0; k < Math.round(seconds * 60); k++) {
      tracker.update(figureFor(f, null, shape), 1 / 60);
      sand.step(tracker.vibrations().map((v) => ({ field: compileField(shape, v.terms), power: v.gain * v.gain })), 0.75, 1 / 60);
    }
  };
  run(notes[0], 3);
  for (let n = 1; n < notes.length; n++) {
    run(notes[n], 0.1); // the tracker waits a tenth of a second before it switches
    times.forEach((t, i) => {
      if (i) run(notes[n], t - times[i - 1]);
      r.draw(sand);
      g.drawImage(r.canvas, i * T, (n - 1) * T);
      g.fillStyle = '#ff0'; g.font = '15px sans-serif'; g.fillText(`${t} s`, i * T + 16, (n - 1) * T + 26);
    });
    run(notes[n], 1);
  }
  return sheet.toDataURL('image/png');
}, [shape, look]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log('wrote', out);
await browser.close();
