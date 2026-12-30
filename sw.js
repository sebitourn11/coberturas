// Service worker de Coberturas ACTION: la app abre aunque no haya señal.
// Primero intenta traer la versión nueva (así cada cambio llega solo) y si no hay red usa la guardada.
const CACHE = 'coberturas-v5';
const BASE = ['./', './index.html', './app.js', './config.js', './fb.js', './pdf.js', './jspdf.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png',
  './icons/logo-action.png', './icons/logo-coca.png', './icons/logo-action-blanco.png', './icons/logo-coca-blanco.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
function conTiempo(p, ms) { return new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error('lento')), ms); p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); mal(e); }); }); }
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase y demás: directo
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const red = fetch(req, { cache: 'no-cache' }).then(r => { if (r && r.ok) cache.put(req, r.clone()); return r; });
    try { return await conTiempo(red, 5000); }
    catch (_) {
      const guardada = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
      if (guardada) return guardada;
      return red;
    }
  })());
});
