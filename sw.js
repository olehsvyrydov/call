// Keeps the call page on the device, so that it opens when its website cannot be reached.
// With a network the newest page is fetched. The kept one is for when that fails or takes long. What arrives late is kept for the next time.
const KEPT = 'call-page';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// A wake-up from the notification service of the browser: somebody in the list calls while the page is closed.
// The page has left a note here with the names, so the notice can say who it is. Nothing else of the call is known here.
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let who = '';
    try {
      const said = e.data?.json();
      const kept = await (await caches.open('call-data')).match(new URL('people', self.registration.scope));
      who = ((kept ? await kept.json() : []).find((p) => p.topic === said?.topic)?.name ?? '').slice(0, 40);
    } catch { /* the notice names nobody */ }
    const ru = (self.navigator.language ?? '').startsWith('ru');
    const body = who ? (ru ? `Звонок: ${who}. Нажмите, чтобы ответить.` : `${who} is calling. Tap to answer.`) : (ru ? 'Вам звонят. Нажмите, чтобы ответить.' : 'Somebody is calling. Tap to answer.');
    await self.registration.showNotification(ru ? 'Звонок' : 'Call', { body, tag: 'call', renotify: true, requireInteraction: true, icon: 'icon-192.png' });
  })());
});
// A press on the notice of a call brings the page to the front, or opens it.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow(self.registration.scope))));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    // What stands behind ? and # is for the page itself, so every link is the same file.
    const cache = await caches.open(KEPT), key = u.origin + u.pathname;
    const fetched = fetch(key, { cache: 'no-store' }).then(async (fresh) => { if (fresh.ok) await cache.put(key, fresh.clone()); return fresh; });
    try {
      return await Promise.race([fetched, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500))]);
    } catch {
      // On a slow network the answer is the kept page. The newest one is still on its way, and replaces the kept one when it is here:
      // a device that is always on a slow network would otherwise keep the page of its first visit for good.
      e.waitUntil(fetched.catch(() => {}));
      return (await cache.match(key)) ?? fetched.catch(() => Response.error());
    }
  })());
});
