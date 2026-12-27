import { chargeCumulee, type SeanceCharge } from './charge';
import { uneFois, type SortieCourable } from './comptage';
import { lundiDe, syntheseCharge } from './performance';

/** Résumé de la semaine civile du journal propriétaire, sans nouvelle formule ni lecture de données. */
export function resumeChargeJournal(sorties: readonly (SeanceCharge & SortieCourable)[], aujourdhui: string) {
  const lundi = lundiDe(aujourdhui);
  const semaine = uneFois(sorties).filter((s) => lundi !== null && s.date >= lundi && s.date <= aujourdhui);
  return { dureeS: syntheseCharge(semaine, aujourdhui).dureeS, charge: chargeCumulee(semaine) };
}
