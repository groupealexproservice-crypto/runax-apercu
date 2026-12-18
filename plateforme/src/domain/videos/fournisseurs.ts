import type { FournisseurVideo, RefVideo, VideoResolue } from './types';

/**
 * Fichiers servis par le site (V1). Pour une vidéo `id`, le dossier public/videos/<id>/ contient
 * video.webm, video.mp4, fr.vtt (sous-titres) et affiche.jpg.
 */
export const fournisseurLocal: FournisseurVideo = {
  id: 'local',
  resoudre: (id) => {
    const base = `/videos/${encodeURIComponent(id)}`;
    return {
      sources: [
        { src: `${base}/video.webm`, type: 'video/webm' },
        { src: `${base}/video.mp4`, type: 'video/mp4' },
      ],
      pistes: [{ src: `${base}/fr.vtt`, langue: 'fr', libelle: 'Français', type: 'captions' }],
      affiche: `${base}/affiche.jpg`,
      largeur: 1280,
      hauteur: 720,
    };
  },
};

/** Ajouter un fournisseur ici (Cloudflare Stream, Mux, Shopify Files) suffit à le rendre utilisable. */
const fournisseurs: Record<string, FournisseurVideo> = {
  [fournisseurLocal.id]: fournisseurLocal,
};

/** Vidéo prête à lire, ou null quand elle est à produire ou mal référencée. */
export function resoudreVideo(ref: RefVideo): VideoResolue | null {
  if (ref.statut === 'a-produire' || !ref.fournisseur || !ref.id) return null;
  const f = fournisseurs[ref.fournisseur];
  return f ? f.resoudre(ref.id) : null;
}

export const fournisseursConnus = () => Object.keys(fournisseurs);
