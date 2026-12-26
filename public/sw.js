// Sale Update - Service Worker for PWA
const CACHE_NAME = 'sale-update-v3';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.png',
  '/icons/icon.svg',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/icon-512x512-maskable.png'
];

// Install event: Pre-cache core app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Pre-cache non-fatal error:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// Activate event: Clean up old caches & take control immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Removing old cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event:
// - Never intercept Vite dev modules (/src/, /@vite, /node_modules/, .ts/.tsx) or sw.js.
// - Network-First for dynamic data (Google Sheets, Firebase, APIs, Auth) and JS/CSS bundles.
// - Stale-While-Revalidate only for immutable static images/icons/fonts/manifest.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Non-GET requests and cross-origin requests bypass SW cache
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // Never intercept Vite dev server modules, HMR, APK downloads, or the service worker script itself
  const isDevModuleOrSw =
    url.pathname === '/sw.js' ||
    url.pathname.startsWith('/downloads/') ||
    /\.apk(\?.*)?$/i.test(url.pathname) ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    /\.(ts|tsx|jsx|mjs)(\?.*)?$/.test(url.pathname);

  if (isDevModuleOrSw) {
    return;
  }

  // Bypass cache for API queries and cache-busted requests
  const isDynamicData =
    url.pathname.startsWith('/api/') ||
    url.searchParams.has('output=csv') ||
    url.searchParams.has('t=') ||
    url.searchParams.has('_');

  if (isDynamicData) {
    event.respondWith(
      fetch(event.request).catch((err) => {
        console.warn('[SW] Dynamic data network failed:', err);
        return new Response(JSON.stringify({ error: 'Network unavailable' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Navigation requests (HTML document): Network-First, fallback to cached index.html
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match('/index.html') || caches.match('/');
        })
    );
    return;
  }

  // JS/CSS bundles: Network-First so newly deployed chunks always stay in sync
  if (url.pathname.startsWith('/assets/') || /\.(js|css)(\?.*)?$/.test(url.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Static Media/Manifest/Icons: Stale-While-Revalidate
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
