/*
 * Service worker de RUNAX (A5). Règles et raisons : docs/application-installable.md.
 *
 * - Navigations : toujours par le réseau. Si le réseau manque, la page hors ligne (gardée à l'installation) s'affiche.
 *   Aucune page n'est mise en cache : ni l'espace personnel, ni la communauté, ni aucune autre page du site.
 * - Fichiers construits de Next.js (/_next/static/, noms uniques et contenu immuable : scripts, styles, polices) :
 *   servis depuis le cache s'ils y sont, sinon par le réseau, puis gardés si la réponse le permet.
 * - Page hors ligne, sa feuille de style et le logo : par le réseau d'abord, la copie gardée servant hors ligne.
 * - Tout le reste (données des pages, formulaires, images, autres sites, toute requête autre que GET) : le service
 *   worker n'intervient pas, et rien n'est gardé.
 *
 * Une réponse n'est gardée que si elle réussit, vient du site lui-même et n'interdit pas la mise en cache
 * (Cache-Control sans « no-store » ni « private »). Les caches d'une ancienne version sont supprimés à l'activation.
 */
'use strict';

const VERSION = '1';
const CACHE = `runax-statique-v${VERSION}`;
const PREFIXE_CACHES = 'runax-';
const PAGE_HORS_LIGNE = '/hors-ligne.html';
const FICHIERS_HORS_LIGNE = [PAGE_HORS_LIGNE, '/hors-ligne.css', '/marque/runax-logo-officiel.svg'];
const ENTREES_MAX = 150;

function estConstruit(url) {
  return url.pathname.startsWith('/_next/static/');
}

function estHorsLigne(url) {
  return FICHIERS_HORS_LIGNE.includes(url.pathname) && url.search === '';
}

function gardable(reponse) {
  if (!reponse || !reponse.ok || reponse.type !== 'basic') return false;
  const regle = (reponse.headers.get('Cache-Control') || '').toLowerCase();
  return !regle.includes('no-store') && !regle.includes('private');
}

/** Retire les plus anciens fichiers construits au-delà de ENTREES_MAX ; la page hors ligne n'est jamais retirée. */
async function limiter(cache) {
  const cles = (await cache.keys()).filter((requete) => estConstruit(new URL(requete.url)));
  const enTrop = cles.length - ENTREES_MAX;
  for (const requete of cles.slice(0, Math.max(0, enTrop))) await cache.delete(requete);
}

async function naviguer(requete) {
  try {
    return await fetch(requete);
  } catch (erreur) {
    const page = await caches.match(PAGE_HORS_LIGNE, { cacheName: CACHE });
    if (page) return page;
    throw erreur;
  }
}

async function construit(requete) {
  const cache = await caches.open(CACHE);
  const gardee = await cache.match(requete);
  if (gardee) return gardee;
  const reponse = await fetch(requete);
  if (gardable(reponse)) {
    await cache.put(requete, reponse.clone());
    await limiter(cache);
  }
  return reponse;
}

async function horsLigne(requete) {
  const cache = await caches.open(CACHE);
  try {
    const reponse = await fetch(requete);
    if (gardable(reponse)) await cache.put(requete, reponse.clone());
    return reponse;
  } catch (erreur) {
    const gardee = await cache.match(requete);
    if (gardee) return gardee;
    throw erreur;
  }
}

self.addEventListener('install', (evenement) => {
  evenement.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Sans témoin et sans le cache HTTP : la page hors ligne est la même pour tout le monde.
      await cache.addAll(
        FICHIERS_HORS_LIGNE.map((chemin) => new Request(chemin, { cache: 'reload', credentials: 'omit' })),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    (async () => {
      const noms = await caches.keys();
      await Promise.all(
        noms.filter((nom) => nom.startsWith(PREFIXE_CACHES) && nom !== CACHE).map((nom) => caches.delete(nom)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (evenement) => {
  const requete = evenement.request;
  if (requete.method !== 'GET') return;
  const url = new URL(requete.url);
  if (url.origin !== self.location.origin) return;
  if (requete.mode === 'navigate') {
    evenement.respondWith(naviguer(requete));
  } else if (estConstruit(url)) {
    evenement.respondWith(construit(requete));
  } else if (estHorsLigne(url)) {
    evenement.respondWith(horsLigne(requete));
  }
});
