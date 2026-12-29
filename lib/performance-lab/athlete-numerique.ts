/**
 * Athlète numérique : représentation statistique tirée du journal et du profil Lab.
 * Ce n'est pas un double biologique.
 */

import { selectionDernierTest, type ConflitTest } from './essais';

export interface AthleteNumerique {
  nature: 'statistique';
  conflitTest?: ConflitTest;
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  seancesJournal: number;
  metresConnus: number;
  dernierTestValide: { protocole: string; date: string; distanceM: number; dureeS: number } | null;
}

export function assemblerAthleteNumerique(entree: {
  discipline: string | null;
  objectif: string | null;
  versionProfil: number | null;
  seances: readonly { distanceM: number; doublonDe: string | null; sport?: string; origine?: string }[];
  tests: readonly { protocole: string; date: string; distanceM: number; dureeS: number; valideHumain: boolean }[];
}): AthleteNumerique {
  const retenues = entree.seances.filter(
    (seance) =>
      seance.doublonDe === null &&
      Number.isFinite(seance.distanceM) &&
      seance.distanceM >= 0 &&
      (seance.sport === undefined || seance.sport === 'course') &&
      seance.origine !== 'strava',
  );
  const { test: dernier, conflit } = selectionDernierTest(entree.tests.filter((test) => test.valideHumain));
  return {
    ...(conflit ? { conflitTest: conflit } : {}),
    nature: 'statistique',
    discipline: entree.discipline,
    objectif: entree.objectif,
    versionProfil: entree.versionProfil,
    seancesJournal: retenues.length,
    metresConnus: retenues.reduce((total, seance) => total + seance.distanceM, 0),
    dernierTestValide: dernier
      ? { protocole: dernier.protocole, date: dernier.date, distanceM: dernier.distanceM, dureeS: dernier.dureeS }
      : null,
  };
}
