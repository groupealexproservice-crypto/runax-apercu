/**
 * Couleurs des images à partager, dessinées par le serveur (lib/serveur/image-partage.tsx) ou dans le navigateur
 * (components/recap/dessin.ts). Ni l'un ni l'autre ne lit les variables du thème : celles du thème sombre
 * (app/styles/base.css) sont redites ici, et un test vérifie qu'elles y sont encore.
 */
export const COULEURS_IMAGE = {
  fond: '#0a0a0c',
  texte: '#f5f4f1',
  discret: '#a7a5a0',
  tartan: '#ff6038',
} as const;
