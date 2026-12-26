/**
 * Avis du coach dans le Performance Lab.
 * L'athlète ne reçoit que l'avis publié. Un brouillon, des coordonnées ou une information de santé n'entrent pas ici.
 */

import { estDateIso, nettoyerTexte } from '@/lib/domain/validation';

export const AVIS_MAX = 2000;
export const STATUTS_AVIS_LAB = ['brouillon', 'publie'] as const;
export type StatutAvisLab = (typeof STATUTS_AVIS_LAB)[number];

export interface AvisLab {
  texte: string;
  date: string;
  statut: StatutAvisLab;
}

export function validerTexteAvis(texte: string): string | null {
  const propre = nettoyerTexte(texte, true);
  const n = [...propre].length;
  if (n < 1 || n > AVIS_MAX) return null;
  return propre;
}

export function avisVisibleAthlete(avis: AvisLab | null): { texte: string; date: string } | null {
  if (!avis || avis.statut !== 'publie') return null;
  if (!estDateIso(avis.date) || avis.texte.length === 0) return null;
  return { texte: avis.texte, date: avis.date };
}

/** Un changement de plan n'est applicable qu'après validation explicite de l'athlète. */
export function planApplicable(decision: 'acceptee' | 'refusee' | null): boolean {
  return decision === 'acceptee';
}
