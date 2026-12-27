/**
 * Thème de l'interface : clair (la direction Performance Lab) ou sombre. Le thème de départ se règle ici, à la ligne
 * THEME_PAR_DEFAUT, et nulle part ailleurs ; les couleurs des deux thèmes sont dans app/styles/base.css. Chaque personne
 * peut changer de thème (components/layout/BasculeTheme.tsx) : son choix reste dans son navigateur, il n'est ni envoyé
 * ni enregistré par le site.
 */
export type Theme = 'sombre' | 'clair';

export const THEME_PAR_DEFAUT: Theme = 'clair';

/** Clé du choix dans le stockage du navigateur. */
export const CLE_THEME = 'benex-theme';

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
