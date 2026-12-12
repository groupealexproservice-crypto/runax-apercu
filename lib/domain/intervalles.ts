/**
 * Séance d'intervalles : efforts et récupérations alternés.
 * Les phases sont calculées une fois ; le temps écoulé est lu depuis l'horloge par l'appelant
 * (horodatages), ce qui garde le minuteur juste même quand l'onglet passe en arrière-plan.
 */

export interface PlanIntervalles {
  effortSec: number;
  recupSec: number;
  repetitions: number;
}

export type TypePhase = 'effort' | 'recuperation';

export interface Phase {
  type: TypePhase;
  /** Numéro de répétition (1 à n) pour l'effort, ou de la récupération qui le suit. */
  rep: number;
  debutSec: number;
  finSec: number;
  dureeSec: number;
}

export const LIMITES_INTERVALLES = {
  effortSec: { min: 5, max: 3600 },
  recupSec: { min: 0, max: 3600 },
  repetitions: { min: 1, max: 200 },
} as const;

export function validerIntervalles(plan: PlanIntervalles): string | null {
  const { effortSec, recupSec, repetitions } = plan;
  if (
    !Number.isInteger(repetitions) ||
    repetitions < LIMITES_INTERVALLES.repetitions.min ||
    repetitions > LIMITES_INTERVALLES.repetitions.max
  ) {
    return 'Le nombre de répétitions doit être un entier entre 1 et 200.';
  }
  if (
    !Number.isFinite(effortSec) ||
    effortSec < LIMITES_INTERVALLES.effortSec.min ||
    effortSec > LIMITES_INTERVALLES.effortSec.max
  ) {
    return "La durée d'effort doit être entre 5 secondes et 1 heure.";
  }
  if (
    !Number.isFinite(recupSec) ||
    recupSec < LIMITES_INTERVALLES.recupSec.min ||
    recupSec > LIMITES_INTERVALLES.recupSec.max
  ) {
    return 'La durée de récupération doit être entre 0 seconde et 1 heure.';
  }
  return null;
}

/** Effort puis récupération, répétés ; pas de récupération après le dernier effort. */
export function construirePhases(plan: PlanIntervalles): Phase[] {
  const erreur = validerIntervalles(plan);
  if (erreur) throw new RangeError(erreur);
  const phases: Phase[] = [];
  let curseur = 0;
  for (let rep = 1; rep <= plan.repetitions; rep++) {
    phases.push({ type: 'effort', rep, debutSec: curseur, finSec: curseur + plan.effortSec, dureeSec: plan.effortSec });
    curseur += plan.effortSec;
    if (rep < plan.repetitions && plan.recupSec > 0) {
      phases.push({
        type: 'recuperation',
        rep,
        debutSec: curseur,
        finSec: curseur + plan.recupSec,
        dureeSec: plan.recupSec,
      });
      curseur += plan.recupSec;
    }
  }
  return phases;
}

export function dureeTotaleSec(plan: PlanIntervalles): number {
  return construirePhases(plan).reduce((total, p) => Math.max(total, p.finSec), 0);
}

export type EtatMinuteur =
  | { statut: 'termine' }
  | { statut: 'en-cours'; phase: Phase; restantSec: number; indexPhase: number; repetitionsRestantes: number };

/** Phase en cours à un instant donné (secondes écoulées depuis le départ). */
export function etatMinuteur(tEcouleSec: number, phases: Phase[], repetitions: number): EtatMinuteur {
  const t = Math.max(0, tEcouleSec);
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    if (!phase) continue;
    if (t < phase.finSec) {
      return {
        statut: 'en-cours',
        phase,
        restantSec: Math.ceil(phase.finSec - t),
        indexPhase: i,
        // Efforts qui restent, phase en cours comprise.
        repetitionsRestantes: Math.max(0, repetitions - (phase.type === 'effort' ? phase.rep - 1 : phase.rep)),
      };
    }
  }
  return { statut: 'termine' };
}
