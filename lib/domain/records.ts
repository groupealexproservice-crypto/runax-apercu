/** Records de course à pied, lus uniquement dans le journal. Aucune valeur n’est estimée. */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { courses, type SortieCourable } from './comptage';

export interface SortieRecord extends SortieCourable {
  titre: string;
  date: string;
  dureeS: number;
  allure: string;
}

export interface RecordsJournal {
  distance: SortieRecord | null;
  duree: SortieRecord | null;
  allure: SortieRecord | null;
}

export interface RecordDistance {
  id: DistanceRecord;
  label: string;
  sortie: SortieRecord | null;
}

export const DISTANCES_RECORD = [
  { id: '1km', label: '1 km', metres: 1000 },
  { id: '5km', label: '5 km', metres: 5000 },
  { id: '10km', label: '10 km', metres: 10000 },
  { id: 'semi', label: 'Semi-marathon', labelEn: 'Half marathon', metres: 21097.5 },
  { id: 'marathon', label: 'Marathon', metres: 42195 },
] as const;
export type DistanceRecord = (typeof DISTANCES_RECORD)[number]['id'];

/** Nom d'une distance standard dans la langue de la page : « 5 km », « Semi-marathon », « Half marathon ». */
export function nomDeDistance(id: DistanceRecord, langue: Locale): string {
  const distance = DISTANCES_RECORD.find((d) => d.id === id) ?? DISTANCES_RECORD[0];
  return langue === 'en' && 'labelEn' in distance ? distance.labelEn : distance.label;
}

/** Comparaison stricte : à égalité, la première sortie du journal reste le record. */
function allurePlusRapide(a: SortieRecord, b: SortieRecord): boolean {
  const gauche = a.dureeS * b.distanceM;
  const droite = b.dureeS * a.distanceM;
  // Les mètres et secondes entiers validés (300 km, 72 h) donnent des produits entiers exacts.
  if ([a.dureeS, a.distanceM, b.dureeS, b.distanceM, gauche, droite].every(Number.isSafeInteger)) {
    return gauche < droite;
  }
  // Garder le domaine historique des nombres finis hors de la saisie validée (fractionnaires ou très grands).
  return a.dureeS / (a.distanceM / 1000) < b.dureeS / (b.distanceM / 1000);
}

export function recordsDuJournal(sorties: readonly SortieRecord[]): RecordsJournal {
  let distance: SortieRecord | null = null;
  let duree: SortieRecord | null = null;
  let allure: SortieRecord | null = null;
  for (const sortie of courses(sorties)) {
    if (!distance || sortie.distanceM > distance.distanceM) distance = sortie;
    if (!duree || sortie.dureeS > duree.dureeS) duree = sortie;
    if (
      Number.isFinite(sortie.distanceM) &&
      Number.isFinite(sortie.dureeS) &&
      sortie.distanceM >= 1000 &&
      sortie.dureeS > 0 &&
      (!allure || allurePlusRapide(sortie, allure))
    ) {
      allure = sortie;
    }
  }
  return { distance, duree, allure };
}

/**
 * Meilleur temps sur une distance standard : la sortie doit atteindre la distance et ne pas la dépasser de plus de 2 %.
 * Une sortie plus longue n'est pas découpée pour inventer un temps intermédiaire.
 */
export function recordsParDistance(sorties: readonly SortieRecord[], langue: Locale = defaultLocale): RecordDistance[] {
  const courues = courses(sorties);
  return DISTANCES_RECORD.map((cible) => {
    let meilleure: SortieRecord | null = null;
    for (const sortie of courues) {
      if (sortie.dureeS <= 0) continue;
      if (sortie.distanceM < cible.metres || sortie.distanceM > cible.metres * 1.02) continue;
      if (!meilleure || sortie.dureeS < meilleure.dureeS) meilleure = sortie;
    }
    return { id: cible.id, label: nomDeDistance(cible.id, langue), sortie: meilleure };
  });
}
