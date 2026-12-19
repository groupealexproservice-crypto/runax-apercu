'use client';

import { useEffect } from 'react';

/** Préfixe des caches de BENEX ATHLETIC (public/sw.js) : seuls ceux-là sont retirés quand l'application est désactivée. */
const PREFIXE_CACHES = 'runax-';

/**
 * Application installable (A5) : enregistre le service worker (public/sw.js) quand `actif` est vrai, c'est-à-dire en
 * production et sauf si RUNAX_PWA_DESACTIVEE=true. Sinon, retire un service worker déjà installé et ses caches : la
 * variable sert d'interrupteur de secours, sans nouveau build. Rien n'est affiché.
 */
export function ServiceWorker({ actif }: { actif: boolean }) {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (actif) {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {
        // Enregistrement refusé (navigation privée, réglage du navigateur) : le site fonctionne sans.
      });
      return;
    }
    void (async () => {
      const inscriptions = await navigator.serviceWorker.getRegistrations();
      await Promise.all(inscriptions.map((inscription) => inscription.unregister()));
      if ('caches' in window) {
        const noms = await caches.keys();
        await Promise.all(noms.filter((nom) => nom.startsWith(PREFIXE_CACHES)).map((nom) => caches.delete(nom)));
      }
    })().catch(() => {
      // Retrait impossible (stockage bloqué) : sans enregistrement, le service worker ne revient pas.
    });
  }, [actif]);
  return null;
}
