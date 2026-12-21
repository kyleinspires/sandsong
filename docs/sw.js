// Offline support: keeps a copy of the app on the device after the first visit.
// Change VERSION whenever files change so phones pick up the update.
const VERSION = 'v2-2026-12-20';
const CACHE = 'app-' + VERSION;
const FILES = [
  './',
  'index.html',
  'about.html',
  'css/app.css',
  'js/app.js',
  'js/config.js',
  'js/entitlements.js',
  'js/modes.js',
  'js/sand.js',
  'js/render.js',
  'js/mapper.js',
  'js/looks.js',
  'js/plates.js',
  'js/audio.js',
  'js/pitch.js',
  'js/print.js',
  'js/share.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Use the saved copy right away, and refresh it in the background when online.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const key = req.mode === 'navigate' && url.pathname.endsWith('/') ? new Request(new URL('index.html', self.registration.scope)) : req;
      const hit = await cache.match(key, { ignoreSearch: true });
      const fresh = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
          return res;
        })
        .catch(() => null);
      if (hit) {
        event.waitUntil(fresh);
        return hit;
      }
      const res = await fresh;
      return res || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }),
  );
});
