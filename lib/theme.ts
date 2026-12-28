/**
 * Thème de l'interface : clair (la direction Performance Lab) ou sombre. Le thème de départ se règle ici, à la ligne
 * THEME_PAR_DEFAUT, et nulle part ailleurs ; les couleurs des deux thèmes sont dans app/styles/base.css. Chaque personne
 * peut changer de thème (components/layout/BasculeTheme.tsx) : son choix reste dans son navigateur, il n'est ni envoyé
 * ni enregistré par le site.
 */
export type Theme = 'sombre' | 'clair';

export const THEME_PAR_DEFAUT: Theme = 'clair';

/** Clé du choix dans le stockage du navigateur. */
export const CLE_THEME = 'runax-theme';
/** Clé d'avant le nom RUNAX : lue une fois, puis remplacée, pour que personne ne perde le thème qu'il a choisi. */
export const ANCIENNE_CLE_THEME = 'benex-theme';

function estTheme(valeur: string | null): valeur is Theme {
  return valeur === 'clair' || valeur === 'sombre';
}

/** Choix gardé dans ce navigateur, ou null. Le script de ThemeInitial fait la même chose avant l'affichage. */
export function choixGarde(stockage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): Theme | null {
  const garde = stockage.getItem(CLE_THEME);
  const ancien = stockage.getItem(ANCIENNE_CLE_THEME);
  if (ancien !== null) {
    if (garde === null && estTheme(ancien)) stockage.setItem(CLE_THEME, ancien);
    stockage.removeItem(ANCIENNE_CLE_THEME);
  }
  const choix = garde ?? ancien;
  return estTheme(choix) ? choix : null;
}

/** Barre du navigateur et de l'application installée : la couleur du fond de page (--graphite-0). */
export const COULEUR_BARRE: Record<Theme, string> = { sombre: '#0a0a0c', clair: '#ffffff' };

/**
 * Balise `theme-color` du choix, placée en tête du document : le navigateur prend la première. Celle du serveur, la
 * couleur du thème de départ, reste telle quelle : modifiée avant l'hydratation, React en ajouterait une autre.
 */
export const ID_COULEUR_BARRE = 'couleur-barre';

export function autreTheme(theme: Theme): Theme {
  return theme === 'sombre' ? 'clair' : 'sombre';
}
