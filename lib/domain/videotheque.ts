/**
 * Vidéothèque : filtres combinables, recherche et tri. Fonctions pures sur des entrées déjà chargées.
 * Les contenus vivent dans /content (JSON), jamais dans ce module.
 */

import type { Discipline, Niveau } from './plan';

export type Theme =
  | 'technique'
  | 'methodes-du-monde'
  | 'steeple-piste'
  | 'trail'
  | 'musculation'
  | 'mobilite'
  | 'recuperation'
  | 'prevention'
  | 'nutrition-sommeil';

export const THEMES: Record<Theme, string> = {
  technique: 'Technique de course',
  'methodes-du-monde': 'Méthodes du monde',
  'steeple-piste': 'Steeple et piste',
  trail: 'Trail',
  musculation: 'Musculation',
  mobilite: 'Mobilité',
  recuperation: 'Récupération',
  prevention: 'Prévention',
  'nutrition-sommeil': 'Sommeil et récupération',
};

export interface ItemVideo {
  id: string;
  titre: string;
  resume: string;
  /** Discipline principale ; « general » pour les contenus communs. */
  discipline: Discipline | 'general';
  theme: Theme;
  niveau: Niveau | 'tous';
  dureeMin: number;
  /** Source du média : « exemple » tant que la vidéo RUNAX n'est pas tournée. */
  statut: 'video-runax' | 'video-a-produire' | 'exemple';
  publieLe: string;
  tags: string[];
}

export interface FiltresVideo {
  discipline?: Discipline | 'general' | undefined;
  theme?: Theme | undefined;
  niveau?: Niveau | 'tous' | undefined;
  dureeMax?: number | undefined;
  q?: string | undefined;
}

function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function filtrerVideos(items: readonly ItemVideo[], f: FiltresVideo): ItemVideo[] {
  const requete = f.q ? normaliser(f.q) : '';
  const mots = requete.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (f.discipline && item.discipline !== f.discipline && item.discipline !== 'general') return false;
    if (f.theme && item.theme !== f.theme) return false;
    if (f.niveau && item.niveau !== 'tous' && item.niveau !== f.niveau) return false;
    if (f.dureeMax !== undefined && item.dureeMin > f.dureeMax) return false;
    if (mots.length > 0) {
      const texte = normaliser([item.titre, item.resume, THEMES[item.theme], ...item.tags].join(' '));
      if (!mots.every((m) => texte.includes(m))) return false;
    }
    return true;
  });
}

export type TriVideo = 'recent' | 'duree-croissante' | 'duree-decroissante' | 'titre';

export function trierVideos(items: readonly ItemVideo[], tri: TriVideo): ItemVideo[] {
  const copie = [...items];
  switch (tri) {
    case 'recent':
      return copie.sort((a, b) =>
        a.publieLe < b.publieLe ? 1 : a.publieLe > b.publieLe ? -1 : a.titre.localeCompare(b.titre, 'fr'),
      );
    case 'duree-croissante':
      return copie.sort((a, b) => a.dureeMin - b.dureeMin || a.titre.localeCompare(b.titre, 'fr'));
    case 'duree-decroissante':
      return copie.sort((a, b) => b.dureeMin - a.dureeMin || a.titre.localeCompare(b.titre, 'fr'));
    case 'titre':
      return copie.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  }
}
