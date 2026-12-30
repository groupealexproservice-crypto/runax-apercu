/**
 * RUNAX Performance Score — indice de progression, version 5.
 *
 * Pondération documentée (choix d'ingénierie, pas une vérité scientifique) :
 * - régularité 25 % : séances de course des 28 derniers jours, plafond 12 ;
 * - progression 20 % : volume des 14 derniers jours contre les 14 d'avant, borné ;
 * - performance 20 % : un effort récent d'au moins 3 km existe ;
 * - endurance 15 % : une sortie d'au moins 15 km dans les 28 jours ;
 * - qualité 10 % : un effort ressenti noté à chaque séance ; s’il en manque un, pas de score ;
 * - tolérance 10 % : pas de hausse de charge de plus de 30 % d'une période à l'autre.
 *
 * Les six composantes sont exigées. Aucune renormalisation. Une donnée absente
 * (RPE, durée, charge d’avant) rend le score incomparable : `valeur = null`.
 * Ce n'est ni un diagnostic ni une prédiction de blessure.
 * Strava, les doublons et les autres sports sont exclus.
 *
 * Version 5 : même calcul que la version 4 ; l’absence de course de 3 km a désormais sa propre explication.
 */

import type { EtatLecture } from '@/lib/science/contrat';
import { chargeFenetre } from './charge-interne';
import { borner, dansFenetre, joursAvant } from './dates';
import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { seancesAutorisees } from './filtres';

export const PONDERATION_SCORE = {
  regularite: 0.25,
  progression: 0.2,
  performance: 0.2,
  endurance: 0.15,
  qualite: 0.1,
  tolerance: 0.1,
} as const;

export type NiveauPratique = 'indetermine' | 'debutant' | 'regulier' | 'avance';

export interface SeanceScore {
  date: string;
  distanceM: number;
  dureeS?: number;
  rpe: number | null;
  doublonDe: string | null;
  sport: string;
  origine?: string;
}

export interface ScorePerformance {
  version: 5;
  valeur: number | null;
  etat: EtatLecture;
  confiance: 'insuffisante' | 'moyenne' | 'elevee';
  /** Courses autorisées lues sur 28 jours. */
  seances28: number;
  composantes: {
    regularite: number | null;
    progression: number | null;
    performance: number | null;
    endurance: number | null;
    qualite: number | null;
    tolerance: number | null;
  };
  ponderation: typeof PONDERATION_SCORE;
  niveau: NiveauPratique;
  facteurs: string[];
  explications: FacteurExplique[];
  nature: 'estimation';
  diagnostic: false;
}

const COMPOSANTES_VIDES = {
  regularite: null,
  progression: null,
  performance: null,
  endurance: null,
  qualite: null,
  tolerance: null,
} as const;

export function niveauPratique(metres28: number, seances28: number, allureSKm: number | null): NiveauPratique {
  if (seances28 < 3) return 'indetermine';
  if (metres28 < 20_000 || (allureSKm !== null && allureSKm > 390)) return 'debutant';
  if (metres28 >= 60_000 && allureSKm !== null && allureSKm <= 270) return 'avance';
  return 'regulier';
}

function allureMediane(seances: readonly SeanceScore[]): number | null {
  const allures = seances
    .filter((s) => s.dureeS !== undefined && s.dureeS > 0 && s.distanceM > 0)
    .map((s) => (s.dureeS ?? 0) / (s.distanceM / 1000))
    .sort((a, b) => a - b);
  if (allures.length === 0) return null;
  const milieu = Math.floor(allures.length / 2);
  const haute = allures[milieu];
  if (haute === undefined) return null;
  if (allures.length % 2 === 1) return haute;
  const basse = allures[milieu - 1];
  return basse === undefined ? haute : (basse + haute) / 2;
}

function scoreVide(
  facteurs: string[],
  niveau: NiveauPratique = 'indetermine',
  etat: EtatLecture = 'vide',
  seances28 = 0,
): ScorePerformance {
  return {
    version: 5,
    valeur: null,
    etat,
    confiance: 'insuffisante',
    seances28,
    composantes: { ...COMPOSANTES_VIDES },
    ponderation: PONDERATION_SCORE,
    niveau,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    nature: 'estimation',
    diagnostic: false,
  };
}

function composantesCompletes(composantes: ScorePerformance['composantes']): boolean {
  return (
    composantes.regularite !== null &&
    composantes.progression !== null &&
    composantes.performance !== null &&
    composantes.endurance !== null &&
    composantes.qualite !== null &&
    composantes.tolerance !== null
  );
}

export function scorePerformance(seances: readonly SeanceScore[], aujourdhui: string): ScorePerformance {
  const retenues = seancesAutorisees(seances, aujourdhui);
  const depuis28 = joursAvant(aujourdhui, 28);
  const depuis14 = joursAvant(aujourdhui, 14);
  const recentes = retenues.filter((s) => dansFenetre(s.date, depuis28, aujourdhui));
  const quinzaine = retenues.filter((s) => dansFenetre(s.date, depuis14, aujourdhui));
  const precedente = retenues.filter((s) => dansFenetre(s.date, depuis28, depuis14));
  const metres28 = recentes.reduce((t, s) => t + s.distanceM, 0);
  const niveau = niveauPratique(metres28, recentes.length, allureMediane(recentes));

  if (recentes.length === 0) {
    return scoreVide(['journal-insuffisant', `niveau-${niveau}`], niveau, 'vide');
  }
  if (recentes.length < 3) {
    return scoreVide(['journal-insuffisant', `niveau-${niveau}`], niveau, 'indisponible', recentes.length);
  }

  const regularite = borner(recentes.length / 12);
  const metresRecents = quinzaine.reduce((t, s) => t + s.distanceM, 0);
  const metresAvant = precedente.reduce((t, s) => t + s.distanceM, 0);
  const progression = metresAvant <= 0 ? null : borner(0.5 + (metresRecents - metresAvant) / (2 * metresAvant));
  const performance = recentes.some((s) => s.distanceM >= 3000) ? 1 : 0.3;
  const endurance = recentes.some((s) => s.distanceM >= 15_000) ? 1 : 0.4;
  const avecRpe = recentes.filter((s) => s.rpe !== null && s.rpe >= 1 && s.rpe <= 10).length;
  const qualite = avecRpe === recentes.length ? 1 : null;
  const chargeRecente = chargeFenetre(quinzaine);
  const chargeAvant = chargeFenetre(precedente);
  const tolerance =
    chargeAvant === null || chargeRecente === null || chargeAvant <= 0
      ? null
      : chargeRecente > chargeAvant * 1.3
        ? 0.3
        : 1;

  const codes = [
    'regularite-partielle',
    progression === null ? 'donnees-score-partielles' : 'progression-volume',
    recentes.some((s) => s.distanceM >= 3000) ? 'effort-recent' : 'effort-3km-absent',
    endurance === 1 ? 'endurance-longue' : 'endurance-absente',
    qualite === null ? 'donnees-score-partielles' : 'qualite-rpe',
    tolerance === null ? 'donnees-score-partielles' : tolerance === 0.3 ? 'tolerance-hausse' : 'tolerance-stable',
    `niveau-${niveau}`,
  ];
  const facteurs = [...new Set(codes)];

  const composantes = { regularite, progression, performance, endurance, qualite, tolerance };
  const couvertureComplete = composantesCompletes(composantes);
  const valeur =
    progression === null || qualite === null || tolerance === null
      ? null
      : Math.round(
          100 *
            (regularite * PONDERATION_SCORE.regularite +
              progression * PONDERATION_SCORE.progression +
              performance * PONDERATION_SCORE.performance +
              endurance * PONDERATION_SCORE.endurance +
              qualite * PONDERATION_SCORE.qualite +
              tolerance * PONDERATION_SCORE.tolerance),
        );
  const confiance = valeur === null ? 'insuffisante' : recentes.length >= 8 ? 'elevee' : 'moyenne';
  return {
    version: 5,
    valeur: valeur === null ? null : Math.max(0, Math.min(100, valeur)),
    etat: couvertureComplete && valeur !== null ? 'complete' : 'indisponible',
    confiance: valeur === null ? 'insuffisante' : confiance,
    seances28: recentes.length,
    composantes,
    ponderation: PONDERATION_SCORE,
    niveau,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    nature: 'estimation',
    diagnostic: false,
  };
}
