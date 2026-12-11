/* UltraSeek: offline hra. Hashované súbory a obrázky sa ukladajú pri prvom použití (cache first),
   index.html a katalógy obsahu sa berú zo siete a pri výpadku zo zálohy (network first). */
const VERSION = 'v1';
const CACHE = 'ultraseek-' + VERSION;

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ultraseek-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const networkFirst = async req => {
  try {
    const r = await fetch(req);
    if (r.ok) (await caches.open(CACHE)).put(req, r.clone());
    return r;
  } catch {
    return (await caches.match(req)) || (req.mode === 'navigate' ? await caches.match('./') : Response.error());
  }
};
const cacheFirst = async req => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  // čiastočné odpovede (206, zvuk) sa neukladajú
  if (r.ok && r.status === 200) (await caches.open(CACHE)).put(req, r.clone());
  return r;
};

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return;
  const p = url.pathname;
  if (req.mode === 'navigate' || /\/content\/catalog\/|\/content\/themes\/.*\.json$/.test(p) || p.endsWith('/index.html')) e.respondWith(networkFirst(req));
  else e.respondWith(cacheFirst(req));
});
