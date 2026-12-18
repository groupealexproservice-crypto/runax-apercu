/**
 * Médias de l'accueil. Chaque média tiers doit être inscrit dans docs/licences-medias.md
 * et sur la page « Licences et crédits » avant d'être branché ici.
 *
 * Aucune vidéo n'est branchée : les sites autorisés (Mixkit, Pexels, Coverr) n'étaient pas
 * joignables depuis l'environnement de construction. Le héros affiche donc sa composition
 * graphique et l'étiquette « Vidéo BENEX ATHLETIC à produire ».
 */
export interface VideoHeros {
  /** Fichiers servis depuis /public/media, 720p, sans piste audio. */
  mp4: string;
  webm: string;
  /** Image de repli affichée avant la lecture et en mouvement réduit. */
  poster: string;
  largeur: number;
  hauteur: number;
}

export const videoAccueil: VideoHeros | null = null;
