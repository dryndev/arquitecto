// Service worker: guarda la app en el móvil para que abra sin conexión (también el motor 3D).
// Cada vez que se cambie algún archivo de la app, hay que subir el número de VERSION.
const VERSION = 'arquitecto-v20';
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'mi-casa.js', 'plano.js', 'sync.js', 'tres.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const TRES = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    for (const u of ARCHIVOS) {
      const r = await fetch(new Request(u, { cache: 'reload' }));
      if (!r.ok || (await r.clone().blob()).size === 0) throw new Error(`Archivo vacío o con error: ${u}`);
      await c.put(u, r);
    }
    try { const r = await fetch(TRES, { mode: 'cors' }); if (r.ok) await c.put(TRES, r); } catch { }
  })());
});
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && req.url !== TRES) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const r = await c.match(req, { ignoreSearch: url.origin === location.origin });
    if (r) return r;
    const n = await fetch(req);
    if (req.url === TRES && n.ok) c.put(TRES, n.clone());
    return n;
  })());
});
