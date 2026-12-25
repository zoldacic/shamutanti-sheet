// Offline support. Pages come from the network when possible, so updates arrive on the next open.
// The deploy fills in the version, so every release gets a fresh cache.
const APP = 'shamutanti-app-__VERSION__';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'fonts/alegreya-sans-latin-400-normal.woff2',
  'fonts/alegreya-sans-latin-500-normal.woff2',
  'fonts/alegreya-sans-latin-700-normal.woff2',
  'fonts/alegreya-sans-latin-ext-400-normal.woff2',
  'fonts/alegreya-sans-latin-ext-500-normal.woff2',
  'fonts/alegreya-sans-latin-ext-700-normal.woff2',
  'fonts/grenze-gotisch-latin-600-normal.woff2',
  'fonts/grenze-gotisch-latin-ext-600-normal.woff2',
];
const HOME = new URL('./', self.registration.scope).href;

self.addEventListener('install', (e) => e.waitUntil(
  caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));

// Other apps share this origin, so only delete this app's own old caches.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('shamutanti-app-') && k !== APP) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(HOME)) return;
  e.respondWith((async () => {
    const cache = await caches.open(APP);
    if (e.request.mode === 'navigate') {
      try {
        const res = await fetch(e.request, { cache: 'no-cache' });
        if (res.ok) await cache.put(HOME, res.clone());
        return res;
      } catch { return (await cache.match(HOME)) ?? Response.error(); }
    }
    return (await cache.match(e.request)) ?? fetch(e.request);
  })());
});
