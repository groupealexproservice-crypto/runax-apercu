/**
 * RUNAX Risk Monitor — signaux prudents, version 3.
 * Une charge partielle n’entre pas dans les comparaisons. L’absence de signal n’est pas une assurance.
 * Aucun diagnostic de blessure ni de maladie. Un signal absent n'est pas une assurance.
 * L’ACWR n’est pas un prédicteur fiable de blessure.
 */

import { expliquerFacteur, type FacteurExplique } from './facteurs';

export type CodeSignal =
  | 'charge-hausse'
  | 'rpe-eleve'
  | 'fatigue-declaree'
  | 'historique-court'
  | 'acwr-eleve'
  | 'reprise-apres-interruption'
  | 'monotonie-elevee'
  | 'allure-ralentie';

export interface SignalPrudent {
  code: CodeSignal;
  texte: string;
  texteEn: string;
  diagnostic: false;
  explication: FacteurExplique;
}

export interface EntreeSignaux {
  chargeRecente: number | null;
  chargePrecedente: number | null;
  seancesRpeEleve: number;
  fatigueDeclaree: number | null;
  joursJournal: number;
  acwr: number | null;
  joursSansSeance: number | null;
  monotonie: number | null;
  allureRalentie?: boolean | null;
}

const HAUSSE = 1.3;
const ACWR_ELEVE = 1.5;
const MONOTONIE_ELEVEE = 2;

function signal(code: CodeSignal): SignalPrudent {
  const explication = expliquerFacteur(code);
  return { code, texte: explication.fr, texteEn: explication.en, diagnostic: false, explication };
}

export function signauxPrudents(entree: EntreeSignaux): SignalPrudent[] {
  const signaux: SignalPrudent[] = [];
  if (entree.joursJournal < 28) signaux.push(signal('historique-court'));
  if (
    entree.chargeRecente !== null &&
    entree.chargePrecedente !== null &&
    entree.chargePrecedente > 0 &&
    entree.chargeRecente > entree.chargePrecedente * HAUSSE
  ) {
    signaux.push(signal('charge-hausse'));
  }
  if (entree.seancesRpeEleve >= 2) signaux.push(signal('rpe-eleve'));
  if (entree.fatigueDeclaree !== null && entree.fatigueDeclaree >= 4) signaux.push(signal('fatigue-declaree'));
  if (entree.acwr !== null && entree.acwr > ACWR_ELEVE) signaux.push(signal('acwr-eleve'));
  if (entree.joursSansSeance !== null && entree.joursSansSeance >= 10) {
    signaux.push(signal('reprise-apres-interruption'));
  }
  if (entree.monotonie !== null && entree.monotonie >= MONOTONIE_ELEVEE) signaux.push(signal('monotonie-elevee'));
  if (entree.allureRalentie) signaux.push(signal('allure-ralentie'));
  return signaux;
}
