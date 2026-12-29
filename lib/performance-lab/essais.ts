/**
 * Résultats de tests sportifs : protocole, contexte, validation humaine.
 * Un test non validé n'entre pas dans les mesures du Lab. Aucun diagnostic.
 */

import { estDateIso, nettoyerTexte } from '@/lib/domain/validation';

export const PROTOCOLES_TEST = ['10km', 'semi', 'marathon', 'cooper', 'autre'] as const;
export type ProtocoleTest = (typeof PROTOCOLES_TEST)[number];

/** Tests de terrain de la page des zones, saisis là et nulle part ailleurs. Leurs règles : zones-terrain.ts. */
export const PROTOCOLE_30_MIN = '30min';
export const PROTOCOLE_VITESSE_CRITIQUE = 'vitesse-critique';

export const CONTEXTE_MAX = 500;
export const PROTOCOLE_MAX = 40;

export interface ResultatTest {
  protocole: string;
  contexte: string;
  date: string;
  distanceM: number;
  dureeS: number;
  valideHumain: boolean;
}

export function validerResultatTest(brut: ResultatTest): ResultatTest | null {
  const protocole = nettoyerTexte(brut.protocole);
  const contexte = nettoyerTexte(brut.contexte, true);
  if ([...protocole].length < 2 || [...protocole].length > PROTOCOLE_MAX) return null;
  if ([...contexte].length > CONTEXTE_MAX) return null;
  if (!estDateIso(brut.date)) return null;
  if (!Number.isFinite(brut.distanceM) || brut.distanceM <= 0) return null;
  if (!Number.isFinite(brut.dureeS) || brut.dureeS <= 0) return null;
  return {
    protocole,
    contexte,
    date: brut.date,
    distanceM: brut.distanceM,
    dureeS: brut.dureeS,
    valideHumain: brut.valideHumain === true,
  };
}

/** Un test n'est une mesure utilisable qu'après validation humaine. */
export function testUtilisable(resultat: ResultatTest): boolean {
  return resultat.valideHumain === true;
}

type MesureTest = Pick<ResultatTest, 'protocole' | 'date' | 'distanceM' | 'dureeS'>;

export type ConflitTest = Pick<MesureTest, 'protocole' | 'date'>;

/** Le groupe de rang maximal est retenu s’il concorde ; sinon, aucun test (même plus ancien) n’est substitué. */
export function selectionDernierTest(tests: readonly MesureTest[]): {
  test: MesureTest | null;
  conflit: ConflitTest | null;
} {
  const tries = [...tests].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      a.protocole.localeCompare(b.protocole) ||
      (a.protocole < b.protocole ? -1 : Number(a.protocole > b.protocole)),
  );
  const premier = tries[0];
  if (!premier) return { test: null, conflit: null };
  const contradiction = tries.some(
    (test) =>
      test.date === premier.date &&
      test.protocole === premier.protocole &&
      (test.distanceM !== premier.distanceM || test.dureeS !== premier.dureeS),
  );
  return contradiction
    ? { test: null, conflit: { protocole: premier.protocole, date: premier.date } }
    : { test: premier, conflit: null };
}

/** Compatibilité : les appelants qui n'affichent pas la raison ne lisent que le test. */
export function dernierTestConcordant(tests: readonly MesureTest[]): MesureTest | null {
  return selectionDernierTest(tests).test;
}
