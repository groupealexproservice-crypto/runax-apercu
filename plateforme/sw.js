/* global self, caches, fetch, URL, Response */
/*
 * RUNAX : travailleur de service minimal pour que les outils fonctionnent hors ligne.
 * - Pages : réseau d'abord, cache en secours.
 * - Fichiers statiques (_astro, polices, logo, exemples) : cache d'abord.
 * Aucune donnée personnelle n'est mise en cache : seulement des fichiers publics du site.
 */
const VERSION = 'runax-v2';
const PAGES_OUTILS = [
  '/runax-apercu/plateforme/fr/outils',
  '/runax-apercu/plateforme/fr/outils/minuteur',
  '/runax-apercu/plateforme/fr/outils/chronometre',
  '/runax-apercu/plateforme/fr/outils/allures',
  '/runax-apercu/plateforme/fr/outils/import',
  '/runax-apercu/plateforme/fr/plan',
  '/runax-apercu/plateforme/fr/plan/calendrier',
  '/runax-apercu/plateforme/fr/progression',
  '/runax-apercu/plateforme/fr/mes-donnees',
];

self.addEventListener('install', (evenement) => {
  evenement.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(PAGES_OUTILS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

/* La page envoie la liste des fichiers qu'elle a chargés avant que le travailleur ne la contrôle. */
self.addEventListener('message', (evenement) => {
  const donnees = evenement.data;
  if (!donnees || donnees.type !== 'mettre-en-cache' || !Array.isArray(donnees.urls)) return;
  const urls = donnees.urls.filter((u) => {
    try {
      return new URL(u).origin === self.location.origin;
    } catch {
      return false;
    }
  });
  evenement.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(urls))
      .catch(() => undefined),
  );
});

const statique = (url) =>
  url.pathname.startsWith('/runax-apercu/plateforme/_astro/') ||
  url.pathname.startsWith('/runax-apercu/plateforme/fonts/') ||
  url.pathname.startsWith('/runax-apercu/plateforme/logo/') ||
  url.pathname.startsWith('/runax-apercu/plateforme/exemples/');

self.addEventListener('fetch', (evenement) => {
  const requete = evenement.request;
  if (requete.method !== 'GET') return;
  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;

  if (requete.mode === 'navigate') {
    evenement.respondWith(
      fetch(requete)
        .then((reponse) => {
          if (reponse.ok) {
            const copie = reponse.clone();
            void caches.open(VERSION).then((cache) => cache.put(requete, copie));
          }
          return reponse;
        })
        .catch(() =>
          caches
            .match(requete, { ignoreSearch: true })
            .then((r) => r ?? caches.match('/runax-apercu/plateforme/fr/outils'))
            .then((r) => r ?? Response.error()),
        ),
    );
    return;
  }

  if (statique(url)) {
    evenement.respondWith(
      caches.match(requete).then(
        (enCache) =>
          enCache ??
          fetch(requete).then((reponse) => {
            if (reponse.ok) {
              const copie = reponse.clone();
              void caches.open(VERSION).then((cache) => cache.put(requete, copie));
            }
            return reponse;
          }),
      ),
    );
  }
});
