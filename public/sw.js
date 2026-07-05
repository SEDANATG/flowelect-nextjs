// FlowElect Service Worker v3 — Performance-tuned
// Strategy:
//   /_next/static/*  → cache-first, indefinite (content-hashed by Next.js)
//   static assets    → cache-first (image/icon/font)
//   /api/*           → network-only (fresh data, no caching)
//   navigations      → stale-while-revalidate (instant from cache, refresh in bg)
//   everything else  → network-only

const STATIC_CACHE = 'flowelect-static-v3';
const PAGES_CACHE  = 'flowelect-pages-v3';
const NEXT_CACHE   = 'flowelect-next-v3';
const ALL_CACHES   = [STATIC_CACHE, PAGES_CACHE, NEXT_CACHE];

// Hard cap on the navigation cache so SWR doesn't grow unbounded.
const PAGES_CACHE_MAX = 30;

// ─── INSTALL ───
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.addAll([
        '/manifest.json',
        '/icons/icon-192x192.png',
        '/icons/icon-512x512.png',
        '/icons/apple-touch-icon.png',
        '/images/logo-hcte.jpeg',
        '/images/blason-togo.png',
      ]).catch(() => { /* tolerate single missing asset */ })
    )
  );
  self.skipWaiting();
});

// ─── ACTIVATE ───
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => !ALL_CACHES.includes(n)).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

// ─── FETCH ───
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;
  if (url.origin !== self.location.origin) return;          // only same-origin
  if (url.pathname.startsWith('/api/')) return;              // never cache API

  // /_next/static/* — content-hashed, perfect cache-first + immutable
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, NEXT_CACHE));
    return;
  }

  // /_next/data and /_next/image — pass through (not safe to cache long-term)
  if (url.pathname.startsWith('/_next/')) return;

  // Static assets (images, icons, fonts)
  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // Navigations: stale-while-revalidate so the user sees something instantly.
  if (request.mode === 'navigate') {
    event.respondWith(staleWhileRevalidate(request, PAGES_CACHE));
    return;
  }
});

// ─── Strategies ───

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (e) {
    return cached || Response.error();
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const network = fetch(request).then((response) => {
    if (response && response.ok) {
      cache.put(request, response.clone()).then(() => trimCache(cacheName, PAGES_CACHE_MAX));
    }
    return response;
  }).catch(() => null);

  // Cached response served immediately if available; otherwise wait for network;
  // if both fail, render the offline page.
  return cached || (await network) || offlineFallback();
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxEntries) {
    await cache.delete(keys[0]);
    return trimCache(cacheName, maxEntries);
  }
}

function isStaticAsset(pathname) {
  return /\.(png|jpg|jpeg|gif|svg|ico|webp|avif|woff2?|ttf|eot)(\?.*)?$/.test(pathname);
}

function offlineFallback() {
  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>FlowElect - Hors ligne</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:system-ui,sans-serif;background:#f9fafb;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:2rem}
    .card{text-align:center;max-width:400px}
    .icon{font-size:4rem;margin-bottom:1rem}
    h1{color:#013d35;font-size:1.5rem;margin-bottom:.5rem}
    p{color:#666;line-height:1.6;margin-bottom:1.5rem}
    button{background:#016655;color:#fff;border:none;padding:.75rem 2rem;border-radius:.5rem;font-size:1rem;cursor:pointer}
    button:hover{background:#018a72}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">📡</div>
    <h1>Vous êtes hors ligne</h1>
    <p>Vérifiez votre connexion internet et réessayez.</p>
    <button onclick="location.reload()">Réessayer</button>
  </div>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
