// Keeps the call page on the device, so that it opens when its website cannot be reached.
// With a network the newest page is fetched. The kept one is for when that fails or takes long.
const KEPT = 'call-page';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// A press on the notice of a call brings the page to the front.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((all) => all[0]?.focus()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    // What stands behind ? and # is for the page itself, so every link is the same file.
    const cache = await caches.open(KEPT), key = u.origin + u.pathname;
    try {
      const fresh = await Promise.race([fetch(key, { cache: 'no-store' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500))]);
      if (fresh.ok) await cache.put(key, fresh.clone());
      return fresh;
    } catch {
      return (await cache.match(key)) ?? Response.error();
    }
  })());
});
