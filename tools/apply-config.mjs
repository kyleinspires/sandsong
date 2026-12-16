// Copies the name and site address from docs/js/config.js into the places
// that cannot read JavaScript: link preview tags, page titles, and the install file.
// Usage: npm run apply-config
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const docs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const { CONFIG } = await import(pathToFileURL(path.join(docs, 'js', 'config.js')).href);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const title = `${CONFIG.name}: ${CONFIG.tagline.replace(/\.$/, '')}`;
const img = CONFIG.siteUrl + 'og.jpg';

const blocks = {
  'index.html': [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(CONFIG.description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(CONFIG.name)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(CONFIG.description)}">`,
    `<meta property="og:url" content="${esc(CONFIG.siteUrl)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="Glowing sand forming a geometric figure on a dark metal plate">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(CONFIG.description)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    `<meta name="apple-mobile-web-app-title" content="${esc(CONFIG.name)}">`,
  ],
  'about.html': [
    `<title>About and privacy: ${esc(CONFIG.name)}</title>`,
    `<meta name="description" content="How ${esc(CONFIG.name)} works and how it treats your privacy.">`,
  ],
};

let changed = 0;
for (const [file, lines] of Object.entries(blocks)) {
  const p = path.join(docs, file);
  const src = fs.readFileSync(p, 'utf8');
  const next = src.replace(/<!-- config:start -->[\s\S]*?<!-- config:end -->/, `<!-- config:start -->\n${lines.join('\n')}\n<!-- config:end -->`);
  if (next !== src) { fs.writeFileSync(p, next); changed++; }
}
const mp = path.join(docs, 'manifest.webmanifest');
const man = JSON.parse(fs.readFileSync(mp, 'utf8'));
man.name = CONFIG.name;
man.short_name = CONFIG.name;
const mnext = JSON.stringify(man, null, 2) + '\n';
if (mnext !== fs.readFileSync(mp, 'utf8')) { fs.writeFileSync(mp, mnext); changed++; }
// Also the plain-text names shown before JavaScript runs.
for (const file of ['index.html', 'about.html']) {
  const p = path.join(docs, file);
  const src = fs.readFileSync(p, 'utf8');
  const next = src.replace(/(<[^>]*data-app-name[^>]*>)[^<]*(<)/g, `$1${esc(CONFIG.name)}$2`);
  if (next !== src) { fs.writeFileSync(p, next); changed++; }
}
console.log(changed ? `Updated ${changed} file(s) with the name "${CONFIG.name}".` : 'Everything already matches config.js.');
