// Tiny local web server for testing. Serves the docs folder at /sandsong/ like GitHub Pages.
// Usage: node tools/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const extra = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'audio');
const port = +(process.argv[2] || process.env.PORT || 8123);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.txt': 'text/plain',
};

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  let base = root;
  if (p.startsWith('/test-audio/')) { base = extra; p = p.slice('/test-audio'.length); }
  else if (p === '/sandsong') { res.writeHead(301, { Location: '/sandsong/' }); res.end(); return; }
  else if (p.startsWith('/sandsong/')) p = p.slice('/sandsong'.length);
  else { res.writeHead(404); res.end('not found'); return; }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(base, p);
  if (!file.startsWith(base)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(port, () => console.log(`Serving on http://localhost:${port}/sandsong/`));
