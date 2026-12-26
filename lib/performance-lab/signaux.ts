/**
 * Signaux inhabituels, prudents. Aucun diagnostic de blessure ni de maladie.
 * Un signal absent n'est pas une assurance.
 */

export type CodeSignal = 'charge-hausse' | 'rpe-eleve' | 'fatigue-declaree' | 'historique-court';

export interface SignalPrudent {
  code: CodeSignal;
  texte: string;
  diagnostic: false;
}

export interface EntreeSignaux {
  chargeRecente: number | null;
  chargePrecedente: number | null;
  seancesRpeEleve: number;
  fatigueDeclaree: number | null;
  joursJournal: number;
}

const HAUSSE = 1.3;

export function signauxPrudents(entree: EntreeSignaux): SignalPrudent[] {
  const signaux: SignalPrudent[] = [];
  if (entree.joursJournal < 28) {
    signaux.push({
      code: 'historique-court',
      texte: 'Moins de 28 jours de journal. Les comparaisons de charge restent incomplètes.',
      diagnostic: false,
    });
  }
  if (
    entree.chargeRecente !== null &&
    entree.chargePrecedente !== null &&
    entree.chargePrecedente > 0 &&
    entree.chargeRecente > entree.chargePrecedente * HAUSSE
  ) {
    signaux.push({
      code: 'charge-hausse',
      texte: 'La charge des 7 derniers jours dépasse de plus de 30 % celle des 7 jours d’avant.',
      diagnostic: false,
    });
  }
  if (entree.seancesRpeEleve >= 2) {
    signaux.push({
      code: 'rpe-eleve',
      texte: 'Au moins deux séances récentes ont un effort ressenti élevé.',
      diagnostic: false,
    });
  }
  if (entree.fatigueDeclaree !== null && entree.fatigueDeclaree >= 4) {
    signaux.push({
      code: 'fatigue-declaree',
      texte: 'Une fatigue forte a été déclarée. Ce n’est pas un avis médical.',
      diagnostic: false,
    });
  }
  return signaux;
}
