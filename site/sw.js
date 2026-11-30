const version = new URL(self.location.href).searchParams.get('v');
const cachePrefix = `idleblox:${self.registration.scope}:`;
const cacheName = `${cachePrefix}${version}`;
const indexUrl = new URL('index.html', self.registration.scope).href;
const assets = ['index.html', 'style.css', 'app.js', 'game.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png'].map((path) => new URL(path, self.registration.scope).href);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName)
    .then((cache) => cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const base = new URL(self.registration.scope);
  const isStart = request.mode === 'navigate' && url.origin === base.origin &&
    (url.pathname === base.pathname || url.pathname === new URL(indexUrl).pathname);
  if (!isStart && !assets.includes(url.href)) return;

  event.respondWith(fetch(request).catch(async () => {
    const cached = await (await caches.open(cacheName)).match(isStart ? indexUrl : request);
    return cached ?? Response.error();
  }));
});
