/**
 * Vidéothèque : filtres combinables, recherche et tri. Fonctions pures sur des entrées déjà chargées, dans la langue
 * de la page. Les contenus vivent dans lib/contenu/videos.ts (et leur traduction à côté), jamais dans ce module.
 */

import type { Locale } from '@/lib/i18n/locales';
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

/** Noms des thèmes en anglais (docs/decisions.md, « Cours en anglais »), dans le même ordre. */
export const THEMES_EN: Record<Theme, string> = {
  technique: 'Running technique',
  'methodes-du-monde': 'Methods from around the world',
  'steeple-piste': 'Steeplechase and track',
  trail: 'Trail',
  musculation: 'Strength training',
  mobilite: 'Mobility',
  recuperation: 'Recovery',
  prevention: 'Injury prevention',
  'nutrition-sommeil': 'Sleep and recovery',
};

/** Nom d'un thème dans une langue. */
export function nomTheme(theme: Theme, langue: Locale = 'fr'): string {
  return langue === 'en' ? THEMES_EN[theme] : THEMES[theme];
}

/** Ordre alphabétique de chaque langue, pour le tri par titre. */
const COLLATION: Record<Locale, string> = { fr: 'fr', en: 'en' };

export interface ItemVideo {
  id: string;
  titre: string;
  resume: string;
  /** Discipline principale ; « general » pour les contenus communs. */
  discipline: Discipline | 'general';
  theme: Theme;
  niveau: Niveau | 'tous';
  dureeMin: number;
  /** Source du média : « exemple » tant que la vidéo BENEX ATHLETIC n'est pas tournée. */
  statut: 'video-runax' | 'video-a-produire' | 'exemple';
  publieLe: string;
  tags: string[];
  /**
   * Adresse de la fiche écrite (cours, méthodes ou santé), écrite avec le chemin français de la page : la carte y
   * renvoie dans la langue de la page si elle y est traduite, sinon en français, signalée (components/i18n/Langue.tsx).
   */
  fiche: string;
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

/** Filtre des entrées déjà dans la langue de la page : la recherche porte aussi sur le nom du thème dans cette langue. */
export function filtrerVideos(items: readonly ItemVideo[], f: FiltresVideo, langue: Locale = 'fr'): ItemVideo[] {
  const requete = f.q ? normaliser(f.q) : '';
  const mots = requete.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (f.discipline && item.discipline !== f.discipline && item.discipline !== 'general') return false;
    if (f.theme && item.theme !== f.theme) return false;
    if (f.niveau && item.niveau !== 'tous' && item.niveau !== f.niveau) return false;
    if (f.dureeMax !== undefined && item.dureeMin > f.dureeMax) return false;
    if (mots.length > 0) {
      const texte = normaliser([item.titre, item.resume, nomTheme(item.theme, langue), ...item.tags].join(' '));
      if (!mots.every((m) => texte.includes(m))) return false;
    }
    return true;
  });
}

export type TriVideo = 'recent' | 'duree-croissante' | 'duree-decroissante' | 'titre';

/** Trie des entrées déjà dans la langue de la page ; les titres suivent l'ordre alphabétique de cette langue. */
export function trierVideos(items: readonly ItemVideo[], tri: TriVideo, langue: Locale = 'fr'): ItemVideo[] {
  const copie = [...items];
  const parTitre = (a: ItemVideo, b: ItemVideo) => a.titre.localeCompare(b.titre, COLLATION[langue]);
  switch (tri) {
    case 'recent':
      return copie.sort((a, b) => (a.publieLe < b.publieLe ? 1 : a.publieLe > b.publieLe ? -1 : parTitre(a, b)));
    case 'duree-croissante':
      return copie.sort((a, b) => a.dureeMin - b.dureeMin || parTitre(a, b));
    case 'duree-decroissante':
      return copie.sort((a, b) => b.dureeMin - a.dureeMin || parTitre(a, b));
    case 'titre':
      return copie.sort(parTitre);
  }
}
