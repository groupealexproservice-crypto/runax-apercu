'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';
import { useT } from '@/components/i18n/Langue';
import { autreTheme, CLE_THEME, COULEUR_BARRE, ID_COULEUR_BARRE, THEME_PAR_DEFAUT, type Theme } from '@/lib/theme';

const CHANGEMENT = 'benex:theme';

function lire(): Theme {
  const pose = document.documentElement.dataset.theme;
  return pose === 'clair' || pose === 'sombre' ? pose : THEME_PAR_DEFAUT;
}

function lireServeur(): Theme {
  return THEME_PAR_DEFAUT;
}

/** Choix gardé dans ce navigateur, ou rien. */
function lireChoix(): Theme | null {
  try {
    const garde = localStorage.getItem(CLE_THEME);
    return garde === 'clair' || garde === 'sombre' ? garde : null;
  } catch {
    return null;
  }
}

/** Change les couleurs de la page et de la barre du navigateur, puis prévient les boutons affichés. */
function poser(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  let balise = document.querySelector<HTMLMetaElement>(`meta#${ID_COULEUR_BARRE}`);
  if (balise === null) {
    balise = document.createElement('meta');
    balise.id = ID_COULEUR_BARRE;
    balise.name = 'theme-color';
    document.head.prepend(balise);
  }
  balise.content = COULEUR_BARRE[theme];
  window.dispatchEvent(new Event(CHANGEMENT));
}

function abonner(rappel: () => void): () => void {
  window.addEventListener(CHANGEMENT, rappel);
  return () => window.removeEventListener(CHANGEMENT, rappel);
}

/**
 * Passe du thème sombre au thème clair, et l'inverse (lib/theme.ts). Le bouton nomme le thème qu'il pose. Dans l'en-tête,
 * il n'a que son dessin et son nom pour le lecteur d'écran ; dans le menu mobile, `texte` l'écrit en toutes lettres.
 */
export function BasculeTheme({ texte = false, className }: { texte?: boolean; className?: string }) {
  const t = useT();
  const theme = useSyncExternalStore(abonner, lire, lireServeur);
  const suivant = autreTheme(theme);
  const nom = t(suivant === 'clair' ? 'nav.themeLight' : 'nav.themeDark');

  // Le script de ThemeInitial a déjà posé le choix, sauf sur une page que Next.js rend dans le navigateur (page
  // introuvable) : un script ajouté par React ne s'y exécute pas.
  useLayoutEffect(() => {
    const garde = lireChoix();
    if (garde !== null && garde !== lire()) poser(garde);
  }, []);

  const basculer = () => {
    poser(suivant);
    try {
      localStorage.setItem(CLE_THEME, suivant);
    } catch {
      // Le thème reste appliqué pour cette page, même si le navigateur refuse de garder le choix.
    }
  };

  return (
    <button
      type="button"
      className={className ?? 'theme-bascule'}
      onClick={basculer}
      aria-label={texte ? undefined : nom}
      title={texte ? undefined : nom}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" width="20" height="20">
        <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor" />
      </svg>
      {texte ? nom : null}
    </button>
  );
}
