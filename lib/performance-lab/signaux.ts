/**
 * Signaux inhabituels, prudents. Aucun diagnostic de blessure ni de maladie.
 * Un signal absent n'est pas une assurance.
 */

export type CodeSignal = 'charge-hausse' | 'rpe-eleve' | 'fatigue-declaree' | 'historique-court' | 'allure-ralentie';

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
  joursJournal: number | null;
  allureRalentie?: boolean | null;
}

const HAUSSE = 1.3;

function chargeConnue(valeur: number | null): valeur is number {
  return valeur !== null && Number.isFinite(valeur) && valeur >= 0;
}

export function signauxPrudents(entree: EntreeSignaux): SignalPrudent[] {
  const signaux: SignalPrudent[] = [];
  if (entree.joursJournal === null || entree.joursJournal < 28) {
    signaux.push({
      code: 'historique-court',
      texte: 'Moins de 28 jours de journal. Les comparaisons de charge restent incomplètes.',
      diagnostic: false,
    });
  }
  if (
    chargeConnue(entree.chargeRecente) &&
    chargeConnue(entree.chargePrecedente) &&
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
  if (entree.allureRalentie === true) {
    signaux.push({
      code: 'allure-ralentie',
      texte:
        'L’allure médiane des 7 derniers jours est plus lente de plus de 8 % que celle des 21 jours d’avant. Ce n’est pas un avis médical.',
      diagnostic: false,
    });
  }
  return signaux;
}

function mediane(valeurs: readonly number[]): number | null {
  if (valeurs.length === 0) return null;
  const tri = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(tri.length / 2);
  if (tri.length % 2 === 0) {
    const gauche = tri[milieu - 1];
    const droite = tri[milieu];
    if (gauche === undefined || droite === undefined) return null;
    // Les allures sont positives : éviter le débordement de leur somme.
    return gauche + (droite - gauche) / 2;
  }
  return tri[milieu] ?? null;
}

/** Compare l’allure récente à la référence personnelle. Sans assez de sorties, aucun signal n’est inventé. */
export function allureRalentie(
  seances: readonly { date: string; distanceM: number; dureeS: number }[],
  aujourdhui: string,
): boolean | null {
  const jour = (recul: number) => {
    const instant = Date.parse(`${aujourdhui}T00:00:00.000Z`) - recul * 86_400_000;
    return new Date(instant).toISOString().slice(0, 10);
  };
  const allure = (s: { distanceM: number; dureeS: number }) => {
    if (!Number.isFinite(s.distanceM) || !Number.isFinite(s.dureeS) || s.distanceM <= 0 || s.dureeS <= 0) return null;
    const mesure = s.dureeS / s.distanceM;
    return Number.isFinite(mesure) && mesure > 0 ? mesure : null;
  };
  const recentes = seances
    .filter((s) => s.date > jour(7) && s.date <= aujourdhui)
    .map(allure)
    .filter((v): v is number => v !== null);
  const reference = seances
    .filter((s) => s.date > jour(28) && s.date <= jour(7))
    .map(allure)
    .filter((v): v is number => v !== null);
  const recente = mediane(recentes);
  const avant = mediane(reference);
  if (recente === null || avant === null || recentes.length < 2 || reference.length < 2 || avant <= 0) return null;
  return recente > avant * 1.08;
}
