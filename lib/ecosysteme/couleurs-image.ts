/**
 * Couleurs des images à partager, dessinées par le serveur (lib/serveur/image-partage.tsx) ou dans le navigateur
 * (components/recap/dessin.ts). Ni l'un ni l'autre ne lit les variables du thème : celles du thème sombre
 * (app/styles/base.css) sont redites ici, et un test vérifie qu'elles y sont encore.
 */
export const COULEURS_IMAGE = {
  fond: '#0b0e14',
  texte: '#f3f5f8',
  discret: '#a5b0c2',
  /** La piste d'un challenge et les barres du récapitulatif. */
  tartan: '#3a66f5',
  /** Le chiffre mis en avant : le cobalt qui se lit comme un texte. */
  chiffre: '#9cb5ff',
} as const;

/** Taille lue par les messageries et les réseaux pour un grand aperçu. */
export const TAILLE_APERCU = { width: 1200, height: 630 } as const;
