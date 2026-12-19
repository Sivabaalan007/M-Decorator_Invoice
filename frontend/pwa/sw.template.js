/* Auto-generated PWA Service Worker */
const CACHE_VERSION = '__SW_CACHE_VERSION__';
const PRECACHE_NAME = 'mdecorator-precache-' + CACHE_VERSION;
const RUNTIME_NAME = 'mdecorator-runtime-' + CACHE_VERSION;
const FONT_CACHE_NAME = 'mdecorator-fonts-v1';
const PRECACHE_URLS = /* __SW_PRECACHE_URLS__ */ [];

function resolveInScope(relPath) {
  return new URL(relPath, self.registration.scope).toString();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PRECACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS.map(resolveInScope)))
      .then(() => {
        // Activate immediately on fresh install; wait for user confirmation when updating existing clients.
        if (!self.registration.active) {
          return self.skipWaiting();
        }
        return undefined;
      })
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([PRECACHE_NAME, RUNTIME_NAME, FONT_CACHE_NAME]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => (keep.has(key) ? Promise.resolve() : caches.delete(key)))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function shouldBypassRequest(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // Never intercept health checks, API calls, Netlify Functions, or Firebase Auth/Firestore traffic.
  if (
    url.pathname === '/healthz' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/api/') ||
    url.pathname.includes('/.netlify/functions/')
  ) {
    return true;
  }
  if (
    url.hostname.endsWith('firebaseapp.com') ||
    url.hostname.endsWith('firebaseio.com') ||
    url.hostname.endsWith('firebasestorage.app') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('firestore.googleapis.com')
  ) {
    return true;
  }
  return false;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (shouldBypassRequest(request, url)) return;

  // Google Fonts: stale-while-revalidate so Fraunces works offline after first load.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          const networkFetch = fetch(request)
            .then((response) => {
              if (response && (response.ok || response.type === 'opaque')) {
                cache.put(request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Never intercept the service worker script itself via runtime cache.
  if (url.pathname.endsWith('/sw.js')) return;

  // SPA navigation requests: network-first, falling back to cached index.html offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const contentType = response.headers.get('content-type') || '';
          if (response.ok && !response.redirected && contentType.includes('text/html')) {
            const copy = response.clone();
            caches.open(RUNTIME_NAME).then((c) => c.put(resolveInScope('index.html'), copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cachedShell = await caches.match(resolveInScope('index.html'), { ignoreSearch: true });
          return (
            cachedShell ||
            new Response('Offline — please reconnect and reload.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Hashed Vite assets are immutable: cache-first with runtime cache fallback.
  const scopePath = new URL(self.registration.scope).pathname;
  const isHashedAsset = url.pathname.startsWith(scopePath + 'assets/');
  if (isHashedAsset) {
    event.respondWith(
      caches.match(request, { ignoreSearch: false }).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(RUNTIME_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  // Non-hashed static files (manifest, icons, SVGs): stale-while-revalidate so updates propagate.
  event.respondWith(
    caches.match(request, { ignoreSearch: false }).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(RUNTIME_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || networkFetch;
    })
  );
});
