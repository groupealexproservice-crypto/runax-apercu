/**
 * Données du journal à vérifier avant d'en tirer une conclusion (Performance Lab). Fonctions pures.
 * Le site signale ; il ne corrige rien et n'écarte rien des totaux. Les seuils repèrent une faute de saisie ou un capteur
 * qui s'est trompé : ils ne jugent pas la personne.
 */
import { courses, type SortieComptee } from './comptage';
import type { PassagesStockes } from './passages';
import type { SportSortie, TerrainSortie } from './sorties';
import { ajouterJoursIso } from './validation';

export interface SortieExaminee extends SortieComptee {
  id: string;
  date: string;
  type: string;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  fcMoyenne: number | null;
  fcMax: number | null;
  rpe: number | null;
  passages: PassagesStockes | null;
}

export const CODES_SIGNALEMENT = [
  'allure-impossible',
  'allure-de-marche',
  'pauses-comprises',
  'fc-au-dessus-du-max',
  'denivele-invraisemblable',
] as const;
export type CodeSignalement = (typeof CODES_SIGNALEMENT)[number];

export interface Signalement {
  code: CodeSignalement;
  sortieId: string;
  date: string;
}

export interface ExamenJournal {
  aVerifier: Signalement[];
  /** Courses des 28 derniers jours, et celles à qui il manque une information utile. */
  manques: { sorties: number; sansEffort: number; sansTerrain: number };
  /** Assez de courses récentes pour parler d'une tendance. */
  suffisant: boolean;
}

/** Allure, en s/km, plus rapide qu'aucune course à pied connue de cette longueur : la distance ou la durée est fausse. */
const PLANCHERS = [
  { metres: 21_000, allure: 160 },
  { metres: 5_000, allure: 150 },
  { metres: 1_000, allure: 131 },
] as const;
const ALLURE_DE_MARCHE = 720;
const MONTEE_FORTE_M_KM = 30;
const DENIVELE_MAX_M_KM = 250;
const PART_DE_PAUSES = 0.05;
const FENETRE_JOURS = 28;
const SORTIES_POUR_UNE_TENDANCE = 3;

export function allureImpossible(distanceM: number, dureeS: number): boolean {
  const plancher = PLANCHERS.find(({ metres }) => distanceM >= metres);
  return plancher !== undefined && dureeS / (distanceM / 1000) < plancher.allure;
}

/** Vrai si la durée comprend des arrêts : elle dépasse d'au moins 5 % ce que donnent les kilomètres courus. */
export function pausesComprises({
  distanceM,
  dureeS,
  passages,
}: Pick<SortieExaminee, 'distanceM' | 'dureeS' | 'passages'>): boolean {
  if (passages === null || passages.secondes.length === 0) return false;
  const courues = passages.secondes.reduce((total, secondes) => total + secondes, 0);
  const attendue = (courues / passages.secondes.length) * (distanceM / 1000);
  return dureeS > attendue * (1 + PART_DE_PAUSES);
}

function codesDe(sortie: SortieExaminee, fcMaxConnue: number | null): CodeSignalement[] {
  const km = sortie.distanceM / 1000;
  const allure = sortie.dureeS / km;
  const montee = (sortie.deniveleM ?? 0) / km;
  const codes: CodeSignalement[] = [];
  if (allureImpossible(sortie.distanceM, sortie.dureeS)) codes.push('allure-impossible');
  if (allure > ALLURE_DE_MARCHE && sortie.terrain !== 'sentier' && montee <= MONTEE_FORTE_M_KM) {
    codes.push('allure-de-marche');
  }
  if (pausesComprises(sortie)) codes.push('pauses-comprises');
  const fc = Math.max(sortie.fcMoyenne ?? 0, sortie.fcMax ?? 0);
  if (fcMaxConnue !== null && fc > fcMaxConnue) codes.push('fc-au-dessus-du-max');
  if (montee > DENIVELE_MAX_M_KM) codes.push('denivele-invraisemblable');
  return codes;
}

export function examinerJournal(
  sorties: readonly SortieExaminee[],
  fcMaxConnue: number | null,
  aujourdhui: string,
): ExamenJournal {
  const courues = courses(sorties).sort((a, b) => b.date.localeCompare(a.date));
  const recentes = courues.filter((sortie) => sortie.date > ajouterJoursIso(aujourdhui, -FENETRE_JOURS));
  return {
    aVerifier: courues.flatMap((sortie) =>
      codesDe(sortie, fcMaxConnue).map((code) => ({ code, sortieId: sortie.id, date: sortie.date })),
    ),
    manques: {
      sorties: recentes.length,
      sansEffort: recentes.filter((sortie) => sortie.rpe === null).length,
      sansTerrain: recentes.filter((sortie) => sortie.terrain === null).length,
    },
    suffisant: recentes.length >= SORTIES_POUR_UNE_TENDANCE,
  };
}
