// Cache REF autonome; aucun ancien scan ni ressource tierce.
const CACHE = 'ref-arbitrage-90e6e69efd3c9c6b';
const ASSETS = ["./", "index.html", "ref.css", "ref.js", "00_Patton_Suisse_Feuille_de_route.svg", "Patton_Suisse_FDR_B.svg"].map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ref-arbitrage-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !ASSETS.includes(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(event.request) || Response.error();
  }));
});
