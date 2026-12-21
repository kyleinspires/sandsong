// Project rules from the spec that can be checked by reading files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'test-results', '.tmp', 'test-shots', 'playwright-report'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(html|css|js|mjs|md|json|webmanifest|py|txt)$/.test(e.name) || e.name === 'LICENSE') out.push(p);
  }
  return out;
}
const files = walk('.');

test('no em dashes or en dashes anywhere', () => {
  const dash = new RegExp('[\\u2014\\u2013]');
  const bad = files.filter((f) => dash.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});

test('the site makes no requests to other websites', () => {
  const site = files.filter((f) => f.startsWith('docs'));
  for (const f of site) {
    const src = fs.readFileSync(f, 'utf8');
    const urls = src.match(/(src|href)=["']https?:\/\/[^"']+/g) || [];
    assert.deepEqual(urls, [], f);
    assert.ok(!/fetch\(\s*['"]https?:/.test(src), f);
    assert.ok(!/@import\s+url\(\s*['"]?https?:/.test(src), f);
  }
});

test('no health or "healing frequency" claims', () => {
  const site = files.filter((f) => f.startsWith('docs'));
  for (const f of site) {
    const src = fs.readFileSync(f, 'utf8').toLowerCase();
    for (const word of ['healing', 'heals', 'therapy', 'therapeutic', 'chakra', 'solfeggio', '432 hz', 'vibrational energy']) {
      assert.ok(!src.includes(word), `${f} mentions "${word}"`);
    }
  }
});

test('name and address live in one config file', async () => {
  const { CONFIG } = await import('../../docs/js/config.js');
  assert.equal(CONFIG.siteUrl, 'https://kyleinspires.github.io/sandsong/');
  const html = fs.readFileSync('docs/index.html', 'utf8');
  assert.ok(html.includes(`og:url" content="${CONFIG.siteUrl}"`), 'run npm run apply-config');
  const man = JSON.parse(fs.readFileSync('docs/manifest.webmanifest', 'utf8'));
  assert.equal(man.name, CONFIG.name);
});

test('entitlements says yes to every feature in version 1', async () => {
  const { isUnlocked, FEATURES } = await import('../../docs/js/entitlements.js');
  for (const f of Object.values(FEATURES)) assert.equal(isUnlocked(f), true);
  assert.deepEqual(Object.values(FEATURES).sort(), ['duet', 'extraLooks', 'hexPlate', 'printQuality', 'roundPlate']);
});

test('every script the site uses is saved for offline use', () => {
  const sw = fs.readFileSync('docs/sw.js', 'utf8');
  for (const f of fs.readdirSync('docs/js')) assert.ok(sw.includes(`'js/${f}'`), `${f} is missing from sw.js`);
});
