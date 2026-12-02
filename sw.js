/* ============================================================
   ReteSicura — sw.js (Service Worker)
   Zero dependencies. Offline-first caching strategy.
   ============================================================ */

const CACHE_NAME = 'netsicura-v3';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './docs/assets/icon-192.png',
  './docs/assets/icon-512.png',
  './css/style.css',
  './js/app.js',
  './js/i18n.js',
  './js/mesh.js',
  './js/crdt.js',
  './js/crypto.js',
  './js/ai.js',
  './data/medications.json',
  './i18n/it.json',
  './i18n/en.json',
  './i18n/ar.json',
  './i18n/uk.json'
];

// Install: cache all static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Fetch: cache-first, network fallback with safe Response
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignora endpoint di sviluppo come il WebSocket di Live Server
  if (url.pathname.endsWith('/ws')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;

      return caches.match(event.request, { ignoreSearch: true }).then((cachedNoQuery) => {
        if (cachedNoQuery) return cachedNoQuery;

        return fetch(event.request)
          .then((response) => {
            if (response && response.ok && event.request.method === 'GET') {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, clone);
              });
            }
            return response;
          })
          .catch(() => {
            if (event.request.destination === 'document') {
              return caches.match('./index.html').then(
                (doc) => doc || new Response('Offline', { status: 503, statusText: 'Offline' })
              );
            }
            return new Response('', { status: 504, statusText: 'Gateway Timeout (Offline)' });
          });
      });
    })
  );
});