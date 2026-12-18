/**
 * Le plan reste sur l'appareil (localStorage), sous une seule clé. Rien n'est envoyé.
 * C'est la fonction demandée par la personne, pas un témoin de mesure : voir docs/conformite-loi25.md.
 */
import type { Plan } from '@/domain/plan/types';

const CLE = 'runax.plan';

export function lirePlan(): Plan | null {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return null;
    const p = JSON.parse(brut) as Partial<Plan>;
    if (p.version !== 1 || !Array.isArray(p.semaines) || !p.reponses) return null;
    return p as Plan;
  } catch {
    return null;
  }
}

export function ecrirePlan(plan: Plan): boolean {
  try {
    localStorage.setItem(CLE, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}

export function supprimerPlan(): void {
  try {
    localStorage.removeItem(CLE);
  } catch {
    /* stockage indisponible */
  }
}

export const nouvelIdentifiant = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
