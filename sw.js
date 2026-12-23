// Migration only: retire the former REF root worker after the old home is restored.
// Never claim clients or remove other applications' caches.
const OWN_SCOPE = new URL(self.registration.scope).pathname === '/REF/';
const PREVIOUS_CACHE = 'ref-arbitrage-90e6e69efd3c9c6b';
self.addEventListener('install', event => {
  event.waitUntil(OWN_SCOPE ? self.skipWaiting() : Promise.reject(new Error('Invalid REF root scope')));
});
self.addEventListener('activate', event => {
  if (!OWN_SCOPE) return;
  event.waitUntil((async () => {
    await caches.delete(PREVIOUS_CACHE);
    await self.registration.unregister();
  })());
});
// No fetch handler: the historical root page is served by the network.
