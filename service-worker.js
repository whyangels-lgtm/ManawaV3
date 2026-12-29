const CACHE_NAME = 'manawa-redesign-v20';

const CORE = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './data/poses.js',
  './data/sequences.js',
  './data/yoga-sequences.js',
  './data/maramataka.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/nav-today.svg',
  './icons/nav-practice.svg',
  './icons/nav-library.svg',
  './icons/nav-saved.svg',
  './icons/nav-settings.svg',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key => (key.startsWith('manawa-png-only-') || key.startsWith('manawa-redesign-')) && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;

  // Only cache GET requests for files within this app.
  if (request.method !== 'GET' ||
      !request.url.startsWith(self.registration.scope)) {
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response.ok) {
        try {
          await cache.put(request, response.clone());
        } catch {
          // A failed cache write shouldn't stop the file from loading.
        }
      }

      return response;
    } catch {
      // Use the offline page for navigation, not for missing scripts or images.
      if (request.mode === 'navigate') {
        const page = await cache.match('./index.html');
        if (page) return page;
      }

      return Response.error();
    }
  })());
});
