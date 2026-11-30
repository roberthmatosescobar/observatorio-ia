/* La red tiene prioridad. Sin conexión, conserva la portada y la última edición consultada. */
const PREFIX = 'obs-ia-';
const CACHE = PREFIX + 'pulso-v16';
const INDEX = new URL('index.html', self.registration.scope).href;
const ASSETS = [
  './index.html', './config/lectura.json', './assets/styles.css', './assets/app.js?v=15', './assets/pulso.js?v=15',
  './assets/dashboard.css?v=13', './assets/dashboard.js?v=16',
  './assets/observatorio.js?v=16', './assets/icon.svg', './manifest.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const visit = request.mode === 'navigate';
  if (url.pathname.endsWith('.json')) url.search = '';
  const key = visit ? INDEX : url.href;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, {cache:'no-store'});
      if (response.ok) await cache.put(key, response.clone()).catch(() => {});
      return response;
    } catch {
      return (await cache.match(key)) || new Response('Sin conexión', {status:503});
    }
  })());
});


