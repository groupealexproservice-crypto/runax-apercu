/**
 * Semaine civile du journal : lundi jusqu'au jour fourni, fin incluse.
 * La période précédente s'arrête au même jour de la semaine d'avant.
 * Les dates sont des jours civils AAAA-MM-JJ, déjà rangés dans le fuseau du journal.
 */

import { lundiDe } from '@/lib/domain/performance';
import { ajouterJoursIso, estDateIso } from '@/lib/domain/validation';

export interface FenetreSemaine {
  debut: string;
  fin: string;
  precedentDebut: string;
  precedentFin: string;
}

/** Fenêtre de la semaine en cours et de la même portion de la semaine d'avant. Null si la date est invalide. */
export function fenetreSemaine(aujourdhui: string): FenetreSemaine | null {
  if (!estDateIso(aujourdhui)) return null;
  const debut = lundiDe(aujourdhui);
  if (!debut) return null;
  return {
    debut,
    fin: aujourdhui,
    precedentDebut: ajouterJoursIso(debut, -7),
    precedentFin: ajouterJoursIso(aujourdhui, -7),
  };
}

export function dansFenetre(date: string, debut: string, fin: string): boolean {
  return date >= debut && date <= fin;
}

/** Écart relatif en pourcentage, arrondi à l'entier. Null si la référence est absente ou nulle. */
export function ecartPourcent(actuel: number, precedent: number | null): number | null {
  if (precedent === null || precedent === 0) return null;
  return Math.round(((actuel - precedent) / precedent) * 100);
}
