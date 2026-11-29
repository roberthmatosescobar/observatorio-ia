/* Service worker: la interfaz funciona sin señal; los datos se piden primero a la red. */
const SHELL = 'obs-ia-shell-v1';
const ASSETS = ['./', './index.html', './assets/styles.css', './assets/app.js', './assets/icon.svg', './manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== 'obs-ia-data').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open('obs-ia-data').then((c) => c.put(url.pathname, copy)); return r; })
      .catch(() => caches.open('obs-ia-data').then((c) => c.match(url.pathname))));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
