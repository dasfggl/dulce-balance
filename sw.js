/* Dulce Balance · service worker: funciona sin internet después de la primera visita. */
const VERSION = 'db-v1';
const LOCAL = [
  './', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  "./core/finance.js",
  "./core/models.js",
  "./core/money.js",
  "./core/ops.js",
  "./core/pdf.js",
  "./core/store.js",
  "./core/theme.js",
  "./core/units.js",
  "./ui/agenda.js",
  "./ui/analytics.js",
  "./ui/app.js",
  "./ui/home.js",
  "./ui/kit.js",
  "./ui/manage.js",
  "./ui/quotes.js",
  "./ui/recipes.js",
  "./ui/settings.js",
  './lib/preact.umd.js', './lib/hooks.umd.js', './lib/htm.umd.js', './lib/jspdf.umd.min.js', './lib/pdf.min.js', './lib/pdf.worker.min.js'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(LOCAL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Red primero (para recibir actualizaciones), caché si no hay conexión.
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))));
  } else {
    // Tipografías de Google Fonts: caché primero.
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(req, cp)); } return r; })));
  }
});
