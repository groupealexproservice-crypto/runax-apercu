/**
 * Allures d'entraînement calculées à partir d'une sortie réelle du journal.
 * La formule de Riegel estime un temps sur une autre distance. Ce n'est pas une promesse de course,
 * et aucune allure n'est produite sans une sortie d'au moins 1 km, avec une durée réelle.
 */

import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { courses, type SortieCourable } from './comptage';
import { predireRiegel } from './riegel';

export interface SortieReference extends SortieCourable {
  titre: string;
  date: string;
  dureeS: number;
}

export interface ZoneAllure {
  id: string;
  label: string;
  /** Allure cible, en secondes par kilomètre. */
  allureSKm: number;
}

export interface AlluresCalculees {
  reference: SortieReference;
  zones: ZoneAllure[];
}

const DISTANCE_MIN_M = 1000;

/** Distances standard, en mètres, pour choisir la référence la plus proche d'une course. */
const DISTANCES_REFERENCE_M = [1500, 3000, 5000, 10000, 21097.5, 42195] as const;

const OBJECTIF_KM: Record<string, number> = {
  '800m': 0.8,
  '1500m': 1.5,
  '3000m': 3,
  '3000m-steeple': 3,
  '5000m': 5,
  '10000m': 10,
  '5km': 5,
  '10km': 10,
  semi: 21.0975,
  marathon: 42.195,
};

/** Noms des zones, dans l'ordre d'affichage. */
const ZONES = {
  'fractionne-court': { fr: 'Fractionné court', en: 'Short intervals' },
  'fractionne-long': { fr: 'Fractionné long', en: 'Long intervals' },
  seuil: { fr: 'Seuil / tempo', en: 'Threshold / tempo' },
  specifique: { fr: 'Allure spécifique', en: 'Race-specific pace' },
  active: { fr: 'Endurance active', en: 'Steady endurance' },
  fondamentale: { fr: 'Endurance fondamentale', en: 'Easy endurance' },
  longue: { fr: 'Sortie longue', en: 'Long run' },
  recuperation: { fr: 'Récupération', en: 'Recovery' },
} as const satisfies Record<string, Record<Locale, string>>;

function procheDistance(distanceM: number): boolean {
  return DISTANCES_REFERENCE_M.some((cible) => Math.abs(distanceM - cible) / cible <= 0.03);
}

/**
 * Choisit la course de référence : la plus récente parmi celles proches d'une distance standard,
 * sinon la plus récente d'au moins 1 km. Null si le journal n'en contient aucune.
 */
export function referenceDuJournal(sorties: readonly SortieReference[]): SortieReference | null {
  const valides = courses(sorties).filter((sortie) => sortie.distanceM >= DISTANCE_MIN_M && sortie.dureeS > 0);
  const proches = valides.filter((sortie) => procheDistance(sortie.distanceM));
  const candidates = proches.length > 0 ? proches : valides;
  let choisie: SortieReference | null = null;
  for (const sortie of candidates) {
    if (!choisie || sortie.date > choisie.date) choisie = sortie;
  }
  return choisie;
}

function allurePredite(reference: SortieReference, distanceKm: number): number {
  const temps = predireRiegel(reference.dureeS, reference.distanceM / 1000, distanceKm);
  return temps / distanceKm;
}

/**
 * Zones déterministes dérivées de la référence :
 * fractionné court = allure prédite sur 1 500 m ; fractionné long = 5 km ; seuil = 10 km ;
 * endurance active = marathon ; endurance fondamentale = marathon × 1,15 ;
 * sortie longue = endurance fondamentale ; récupération = fondamentale × 1,08 ;
 * allure spécifique = distance de l'objectif, ou de la référence si l'objectif n'a pas de distance.
 */
export function alluresDepuisReference(
  reference: SortieReference,
  objectif: string,
  langue: Locale = defaultLocale,
): AlluresCalculees | null {
  if (reference.distanceM < DISTANCE_MIN_M || reference.dureeS <= 0) return null;
  const objectifKm = OBJECTIF_KM[objectif] ?? reference.distanceM / 1000;
  const marathon = allurePredite(reference, 42.195);
  const fondamentale = marathon * 1.15;
  const zone = (id: keyof typeof ZONES, allureSKm: number): ZoneAllure => ({ id, label: ZONES[id][langue], allureSKm });
  return {
    reference,
    zones: [
      zone('fractionne-court', allurePredite(reference, 1.5)),
      zone('fractionne-long', allurePredite(reference, 5)),
      zone('seuil', allurePredite(reference, 10)),
      zone('specifique', allurePredite(reference, objectifKm)),
      zone('active', marathon),
      zone('fondamentale', fondamentale),
      zone('longue', fondamentale),
      zone('recuperation', fondamentale * 1.08),
    ],
  };
}
