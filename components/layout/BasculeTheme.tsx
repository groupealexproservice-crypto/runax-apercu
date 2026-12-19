'use client';

import { useSyncExternalStore } from 'react';
import { useT } from '@/components/i18n/Langue';

const CLE = 'benex-theme';
const CHANGEMENT = 'benex-theme';

type Theme = 'clair' | 'sombre';

function lire(): Theme {
  return document.documentElement.dataset.theme === 'sombre' ? 'sombre' : 'clair';
}

function lireServeur(): Theme {
  return 'clair';
}

function abonner(rappel: () => void): () => void {
  window.addEventListener(CHANGEMENT, rappel);
  return () => window.removeEventListener(CHANGEMENT, rappel);
}

/** Bascule le thème clair (défaut) et le thème sombre. Le choix reste dans ce navigateur. */
export function BasculeTheme() {
  const t = useT();
  const theme = useSyncExternalStore(abonner, lire, lireServeur);

  const basculer = () => {
    const suivant: Theme = theme === 'sombre' ? 'clair' : 'sombre';
    if (suivant === 'sombre') document.documentElement.dataset.theme = 'sombre';
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(CLE, suivant);
    } catch {
      // Le thème reste appliqué pour cette page même si le stockage est refusé.
    }
    window.dispatchEvent(new Event(CHANGEMENT));
  };

  return (
    <button
      type="button"
      className="hdr__link theme-bascule"
      onClick={basculer}
      aria-pressed={theme === 'sombre'}
      aria-label={theme === 'sombre' ? t('nav.themeLight') : t('nav.themeDark')}
    >
      {theme === 'sombre' ? t('nav.themeLight') : t('nav.themeDark')}
    </button>
  );
}
