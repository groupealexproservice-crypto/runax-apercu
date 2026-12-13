'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * Jeton d'un lien reçu par courriel (`…/compte/reinitialiser#jeton=…`). Il voyage dans le fragment de l'adresse, que
 * le navigateur n'envoie jamais au serveur : il n'apparaît ni dans les journaux du serveur ni dans l'en-tête Referer.
 * La page le lit, le retire de la barre d'adresse et de l'historique, puis l'envoie dans le corps du formulaire.
 */

let jetonCapture = '';

function lireJeton(): string {
  const brut = new URLSearchParams(window.location.hash.slice(1)).get('jeton');
  if (brut) jetonCapture = brut;
  return jetonCapture;
}

const sansAbonnement = () => () => {};

export function useJetonDuLien(): { jeton: string; pret: boolean } {
  const jeton = useSyncExternalStore(sansAbonnement, lireJeton, () => '');
  const pret = useSyncExternalStore(
    sansAbonnement,
    () => true,
    () => false,
  );
  useEffect(() => {
    if (window.location.hash !== '') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }, []);
  return { jeton, pret };
}
