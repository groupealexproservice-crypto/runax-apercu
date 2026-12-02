// Service worker RUNAX : garde toute l'application disponible hors ligne.
// L'API et les tuiles de carte ne passent jamais par ce cache.
importScripts('sw-fichiers.js');
const VERSION = self.RUNAX_VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(self.RUNAX_FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((rep) => {
    if (rep.ok) { const copie = rep.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); }
    return rep;
  }).catch(async () => {
    const enCache = await caches.match(e.request, { ignoreSearch: true });
    if (enCache) return enCache;
    // Repli sur la page d'accueil seulement pour une navigation, jamais pour un script ou une image.
    if (e.request.mode === 'navigate') return caches.match('index.html');
    return new Response('', { status: 504, statusText: 'Hors ligne' });
  }));
});

// --- Notifications push (contenu déchiffré par le navigateur) ----------------------------------
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { texte: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'RUNAX', {
    body: d.texte || '', icon: 'img/icone-192.png', badge: 'img/icone-192.png', tag: d.tag || undefined, data: { lien: d.lien || '#/notifications' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const cible = new URL(`./${e.notification.data?.lien || '#/accueil'}`, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((fenetres) => {
    const f = fenetres.find((w) => w.url.startsWith(self.registration.scope));
    if (f) { f.navigate(cible).catch(() => {}); return f.focus(); }
    return self.clients.openWindow(cible);
  }));
});
