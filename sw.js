/* Service worker: siempre intenta la red primero (versión más reciente) y usa la copia guardada solo sin señal. */
const CACHE = 'obs-ia-dashboard-v1';
const ASSETS = ['./', './index.html', './assets/styles.css', './assets/app.js', './assets/dashboard.css', './assets/dashboard.js', './assets/icon.svg', './manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;
  e.respondWith(
    fetch(e.request, { cache: 'no-store' })
      .then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return r; })
      .catch(() => caches.match(key).then((hit) => hit || caches.match('./index.html')))
  );
});
