const CACHE_NAME = 'dunia-pwa-v3';
const OFFLINE_URL = '/index.html';

const APP_SHELL_ASSETS = [
  '/',
  OFFLINE_URL,
  '/manifest.json',
  '/logo.png',
  '/favicon-64x64.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

const BYPASS_HOSTS = [
  'googleapis.com',
  'accounts.google.com',
  'oauth2.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseapp.com',
  'firebaseio.com',
  'gstatic.com',
];

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Dunia — Offline</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #F6F4EF; color: #1F1E1A; display: flex; min-height: 100vh; margin: 0; align-items: center; justify-content: center; text-align: center; padding: 24px; }
      main { max-width: 360px; background: #FCFBF8; border: 1px solid #E4DFD4; border-radius: 12px; padding: 28px; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      p { font-size: 14px; color: #6B665D; margin: 0 0 18px; line-height: 1.5; }
      button { background: #1F4E3D; color: #fff; border: 0; border-radius: 6px; padding: 10px 18px; font-size: 14px; cursor: pointer; }
    </style>
  </head>
  <body>
    <main>
      <h1>You are offline</h1>
      <p>Reconnect to the internet to sync your Dunia ledger with Google Drive.</p>
      <button onclick="location.reload()">Try again</button>
    </main>
  </body>
</html>`;

function shouldBypass(url) {
  if (url.origin !== self.location.origin) {
    return true;
  }
  if (url.pathname === '/sw.js') {
    return true;
  }
  if (BYPASS_HOSTS.some((host) => url.hostname.includes(host))) {
    return true;
  }
  if (url.pathname.startsWith('/__/') || url.pathname.startsWith('/api/')) {
    return true;
  }
  return false;
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_ASSETS.map((asset) =>
            cache.add(new Request(asset, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (shouldBypass(url)) return;

  // Network-first for HTML navigations with guaranteed offline Response fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(OFFLINE_URL, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedIndex = await caches.match(OFFLINE_URL);
          if (cachedIndex) return cachedIndex;
          const cachedRoot = await caches.match('/');
          if (cachedRoot) return cachedRoot;
          return new Response(OFFLINE_FALLBACK_HTML, {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        })
    );
    return;
  }

  // Stale-while-revalidate for same-origin static assets with safe offline fallback
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));

      return cached || networkFetch;
    })
  );
});
