/**
 * Temps estimés du Performance Lab : une fourchette, jamais un seul temps (docs/performance-lab.md). Fonctions pures.
 *
 * - Jusqu'au semi-marathon, la formule du calculateur public (lib/domain/riegel.ts), entourée de 4 % : d'une course à
 *   l'autre, un même coureur varie de 1 à 4 % (Hopkins et Hewson, 2001).
 * - Au marathon, la formule est trop rapide pour la plupart des gens. Le Lab part des écarts publiés par Vickers et
 *   Vertosick (2016) avec l'exposant 1,07 : une personne sur deux arrive de 2 min 48 à 19 min 47 après le temps calculé,
 *   10 min 09 au milieu. Rapportés au temps médian de l'étude (environ 3 h 55), ces écarts font 1,2, 4,3 et 8,4 %.
 * - Au-delà de quatre fois et demie la distance courue, rien n'est estimé : aucune de ces études ne le permet.
 */
import { courses, type SortieComptee } from './comptage';
import { MOIS_AVANT_CONFIRMATION, moisDepuis } from './mesures';
import { allureImpossible } from './qualite-donnees';
import { EXPOSANT_RIEGEL, predireRiegel } from './riegel';
import type { SportSortie, TerrainSortie } from './sorties';

export type MethodeEstimation = 'riegel' | 'riegel-marathon';

export interface TempsEstime {
  /** En secondes, arrondies : une estimation à la seconde près serait une fausse précision. */
  basse: number;
  centrale: number;
  haute: number;
  methode: MethodeEstimation;
}

export interface Performance {
  distanceM: number;
  dureeS: number;
}

export const MARGE_COURSE = 0.04;
const EXPOSANT_MARATHON = 1.07;
const ECARTS_MARATHON = { basse: 0.012, centrale: 0.043, haute: 0.084 } as const;
const RAPPORT_MAX = 4.5;
const SEMI_M = 21_097.5;
/** En dessous, un effort ne dit presque rien d'une course de fond. */
const DISTANCE_MIN_M = 3_000;

export function arrondirTemps(secondes: number): number {
  const pas = secondes < 1_800 ? 5 : secondes < 7_200 ? 30 : 60;
  return Math.round(secondes / pas) * pas;
}

/** Temps estimé sur `cibleM`, à partir d'une performance ; null si les deux distances sont trop éloignées. */
export function estimerTemps(performance: Performance, cibleM: number): TempsEstime | null {
  const { distanceM, dureeS } = performance;
  if (distanceM < DISTANCE_MIN_M || dureeS <= 0 || cibleM <= 0) return null;
  const rapport = cibleM / distanceM;
  if (rapport > RAPPORT_MAX || rapport < 1 / RAPPORT_MAX) return null;
  if (cibleM > SEMI_M * 1.05 && rapport > 1) {
    const formule = dureeS * rapport ** EXPOSANT_MARATHON;
    return {
      basse: arrondirTemps(formule * (1 + ECARTS_MARATHON.basse)),
      centrale: arrondirTemps(formule * (1 + ECARTS_MARATHON.centrale)),
      haute: arrondirTemps(formule * (1 + ECARTS_MARATHON.haute)),
      methode: 'riegel-marathon',
    };
  }
  const centre = predireRiegel(dureeS, distanceM / 1000, cibleM / 1000);
  return {
    basse: arrondirTemps(centre * (1 - MARGE_COURSE)),
    centrale: arrondirTemps(centre),
    haute: arrondirTemps(centre * (1 + MARGE_COURSE)),
    methode: 'riegel',
  };
}

export interface SortieDeReference extends SortieComptee {
  id: string;
  date: string;
  type: string;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  rpe: number | null;
}

const EFFORT_DE_COURSE = 8;
const MONTEE_MAX_M_KM = 10;

/**
 * Meilleure performance récente du journal : une compétition, ou un effort noté 8 et plus, sur le plat. Une sortie facile
 * n'en est jamais une : elle dirait la personne plus lente qu'elle ne l'est.
 */
export function referencePourEstimer<T extends SortieDeReference>(sorties: readonly T[], aujourdhui: string): T | null {
  const equivalent10km = (sortie: T) => sortie.dureeS * (10_000 / sortie.distanceM) ** EXPOSANT_RIEGEL;
  const efforts = courses(sorties).filter(
    (sortie) =>
      (sortie.type === 'course' || (sortie.rpe ?? 0) >= EFFORT_DE_COURSE) &&
      sortie.terrain !== 'sentier' &&
      (sortie.deniveleM ?? 0) / (sortie.distanceM / 1000) <= MONTEE_MAX_M_KM &&
      sortie.distanceM >= DISTANCE_MIN_M &&
      sortie.dureeS > 0 &&
      sortie.date <= aujourdhui &&
      moisDepuis(sortie.date, aujourdhui) < MOIS_AVANT_CONFIRMATION &&
      !allureImpossible(sortie.distanceM, sortie.dureeS),
  );
  return efforts.reduce<T | null>(
    (meilleur, sortie) => (meilleur === null || equivalent10km(sortie) < equivalent10km(meilleur) ? sortie : meilleur),
    null,
  );
}
