// Cache REF autonome; aucun ancien scan ni ressource tierce.
const OWN_SCOPE = new URL(self.registration.scope).pathname === '/REF/fiches/';
const PREFIX = 'ref-fiches-/REF/fiches/-';
const CACHE = PREFIX + '90e6e69efd3c9c6b';
const ASSETS = ["./", "index.html", "ref.css", "ref.js", "00_Patton_Suisse_Feuille_de_route.svg", "Patton_Suisse_FDR_B.svg"].map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  if (!OWN_SCOPE) { event.waitUntil(Promise.reject(new Error('Invalid REF fiches scope'))); return; }
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  if (!OWN_SCOPE) return;
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (!OWN_SCOPE || event.request.method !== 'GET' || !ASSETS.includes(event.request.url)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(event.request) || Response.error();
  }));
});
