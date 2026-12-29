/**
 * Signaux du laboratoire : ceux du Risk Monitor (lib/intelligence/risque.ts), sans seconde règle.
 * Aucun diagnostic de blessure ni de maladie. Un signal absent n'est pas une assurance.
 */

import {
  signauxPrudents as signauxDuMoniteur,
  type EntreeSignaux as MesuresDuMoniteur,
  type SignalPrudent,
} from '@/lib/intelligence/risque';

export type { CodeSignal, SignalPrudent } from '@/lib/intelligence/risque';

/** Un journal dont la durée est inconnue compte comme court. Une mesure non fournie reste inconnue. */
export interface EntreeSignaux extends Omit<
  MesuresDuMoniteur,
  'joursJournal' | 'acwr' | 'joursSansSeance' | 'monotonie'
> {
  joursJournal: number | null;
  acwr?: number | null;
  joursSansSeance?: number | null;
  monotonie?: number | null;
}

export function signauxPrudents(entree: EntreeSignaux): SignalPrudent[] {
  return signauxDuMoniteur({
    ...entree,
    joursJournal: entree.joursJournal ?? 0,
    acwr: entree.acwr ?? null,
    joursSansSeance: entree.joursSansSeance ?? null,
    monotonie: entree.monotonie ?? null,
  });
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
