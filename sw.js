// רק מוזיקה – service worker
// The app shell works offline; the AI model and libraries are cached after the first load.
// Radio streams and the station directory always go straight to the network.
const SHELL_CACHE = 'rm-shell-v5';
const LIB_CACHE = 'rm-lib-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];
const LIB = /^https:\/\/(cdn\.jsdelivr\.net\/npm\/(@mediapipe\/tasks-audio|hls\.js)@|storage\.googleapis\.com\/mediapipe-models\/|fonts\.(googleapis|gstatic)\.com\/)/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== LIB_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    // always ask the server (skip the browser's HTTP cache) so a new version shows on the next open
    const res = await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (await cache.match('index.html'));
  }
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // audio streams pass through untouched
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html')) {
      e.respondWith(networkFirst(req));
    } else if (/\.(png|webmanifest|tflite)$/.test(url.pathname)) {
      e.respondWith(cacheFirst(req, url.pathname.endsWith('.tflite') ? LIB_CACHE : SHELL_CACHE));
    }
  } else if (LIB.test(req.url)) {
    e.respondWith(cacheFirst(req, LIB_CACHE));
  }
});
