/**
 * RUNAX Digital Athlete — représentation statistique tirée du journal autorisé et du profil Lab.
 * Ce n'est pas un double biologique. Strava est exclu. Les doublons ne comptent qu'une fois.
 *
 * Version 4 : « doublon ignoré » ne regarde plus que les courses autorisées ; une copie Strava n’y change rien.
 * Version 5 : une sortie Strava datée d’après le jour lu n’est plus comptée parmi les exclusions.
 * Version 6 : le groupe de tests contradictoire de rang maximal est écarté avec sa raison.
 */

import { selectionDernierTest, type ConflitTest } from '@/lib/performance-lab/essais';
import { dansFenetre, joursAvant } from './dates';
import { expliquerFacteurs, type FacteurExplique } from './facteurs';
import { compterStrava, seanceAutorisee, seancesAutorisees } from './filtres';
import { niveauPratique, type NiveauPratique } from './performance-score';

export interface SeanceAthlete {
  date: string;
  distanceM: number;
  dureeS?: number;
  doublonDe: string | null;
  sport?: string;
  origine?: string;
}

export interface AthleteNumerique {
  version: 6;
  conflitTest?: ConflitTest;
  nature: 'statistique';
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  seancesJournal: number;
  metresConnus: number;
  metres7: number;
  metres28: number;
  allureMedianeSKm: number | null;
  niveau: NiveauPratique;
  dernierTestValide: { protocole: string; date: string; distanceM: number; dureeS: number } | null;
  stravaExclues: number;
  facteurs: string[];
  explications: FacteurExplique[];
  diagnostic: false;
}

function allureMediane(seances: readonly SeanceAthlete[]): number | null {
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

export function assemblerAthleteNumerique(entree: {
  aujourdhui: string;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  seances: readonly SeanceAthlete[];
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
}): AthleteNumerique {
  const stravaExclues = compterStrava(entree.seances.filter((s) => s.date <= entree.aujourdhui));
  const courses = entree.seances.filter((s) => s.sport === 'course');
  const retenues = seancesAutorisees(courses, entree.aujourdhui);
  const doublonIgnore = courses.some(
    (s) => s.doublonDe !== null && seanceAutorisee({ ...s, doublonDe: null }, entree.aujourdhui),
  );
  const depuis7 = joursAvant(entree.aujourdhui, 7);
  const depuis28 = joursAvant(entree.aujourdhui, 28);
  const recentes7 = retenues.filter((s) => dansFenetre(s.date, depuis7, entree.aujourdhui));
  const recentes28 = retenues.filter((s) => dansFenetre(s.date, depuis28, entree.aujourdhui));
  const metres28 = recentes28.reduce((t, s) => t + s.distanceM, 0);
  const allure = allureMediane(recentes28);
  const niveau = niveauPratique(metres28, recentes28.length, allure);
  const { test: dernier, conflit } = selectionDernierTest(
    entree.tests.filter(
      (test) => test.valideHumain && test.distanceM > 0 && test.dureeS > 0 && test.date <= entree.aujourdhui,
    ),
  );
  const facteurs = [
    `niveau-${niveau}`,
    ...(stravaExclues > 0 ? ['strava-exclu'] : []),
    ...(doublonIgnore ? ['doublon-ignore'] : []),
    ...(conflit ? ['tests-contradictoires'] : []),
  ];

  return {
    ...(conflit ? { conflitTest: conflit } : {}),
    version: 6,
    nature: 'statistique',
    discipline: entree.discipline,
    objectif: entree.objectif,
    versionProfil: entree.versionProfil,
    seancesJournal: retenues.length,
    metresConnus: retenues.reduce((total, seance) => total + seance.distanceM, 0),
    metres7: recentes7.reduce((t, s) => t + s.distanceM, 0),
    metres28,
    allureMedianeSKm: allure,
    niveau,
    dernierTestValide: dernier
      ? { protocole: dernier.protocole, date: dernier.date, distanceM: dernier.distanceM, dureeS: dernier.dureeS }
      : null,
    stravaExclues,
    facteurs,
    explications: expliquerFacteurs(facteurs),
    diagnostic: false,
  };
}
