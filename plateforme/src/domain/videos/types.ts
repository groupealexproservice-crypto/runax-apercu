/**
 * Référence de vidéo indépendante du fournisseur. Les composants ne voient que ceci :
 * changer de fournisseur (fichiers locaux, Shopify Files, Cloudflare Stream, Mux…) ne touche
 * aucun composant, seulement src/domain/videos/fournisseurs.ts.
 */
export type StatutVideo =
  /** Pas encore tournée : la page affiche « Vidéo BENEX ATHLETIC à produire ». */
  | 'a-produire'
  /** Vidéo de démonstration du lecteur, étiquetée « Exemple ». */
  | 'demonstration'
  /** Vidéo BENEX ATHLETIC disponible. */
  | 'disponible';

export interface RefVideo {
  statut: StatutVideo;
  /** Fournisseur inscrit dans fournisseurs.ts ; absent tant que la vidéo n'existe pas. */
  fournisseur?: string | undefined;
  /** Identifiant chez le fournisseur. */
  id?: string | undefined;
  /** Licence ou provenance, affichée sous le lecteur et inscrite au registre des médias. */
  credit?: string | undefined;
}

export interface SourceVideo {
  src: string;
  type: string;
}

export interface PisteTexte {
  src: string;
  langue: string;
  libelle: string;
  type: 'subtitles' | 'captions';
}

export interface VideoResolue {
  sources: SourceVideo[];
  pistes: PisteTexte[];
  affiche: string | null;
  largeur: number;
  hauteur: number;
}

export interface FournisseurVideo {
  id: string;
  resoudre(id: string): VideoResolue;
}
