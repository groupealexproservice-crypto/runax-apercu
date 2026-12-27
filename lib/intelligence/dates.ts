/**
 * Dates civiles des moteurs d’intelligence. Le jour est toujours fourni par l’appelant.
 * Aucun calcul n’utilise l’horloge du processus, pour rester déterministe.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function estDateIso(valeur: string): boolean {
  if (!ISO.test(valeur)) return false;
  const instant = Date.parse(`${valeur}T00:00:00.000Z`);
  if (!Number.isFinite(instant)) return false;
  return new Date(instant).toISOString().slice(0, 10) === valeur;
}

export function joursAvant(aujourdhui: string, jours: number): string {
  const instant = Date.parse(`${aujourdhui}T00:00:00.000Z`) - jours * 86_400_000;
  return new Date(instant).toISOString().slice(0, 10);
}

export function joursEntre(debut: string, fin: string): number | null {
  if (!estDateIso(debut) || !estDateIso(fin)) return null;
  const a = Date.parse(`${debut}T00:00:00.000Z`);
  const b = Date.parse(`${fin}T00:00:00.000Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Fenêtre glissante : le jour de début est exclu, le jour de fin est inclus. */
export function dansFenetre(date: string, debutExclus: string, finIncluse: string): boolean {
  return date > debutExclus && date <= finIncluse;
}

export function borner(valeur: number, min = 0, max = 1): number {
  if (!Number.isFinite(valeur)) return min;
  return Math.max(min, Math.min(max, valeur));
}
