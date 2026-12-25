import { TIRAGE_FINAL, type RaisonEcart, type StatutGagnant } from '@/lib/domain/concours';
import type { AccesAvantage, StatutMarque } from '@/lib/domain/partenaires';
import { formaterJour } from '@/lib/domain/validation';

/** Mots des pages de l'équipe sur les partenaires et leurs tirages, en français. */

export const ETAT_MARQUE: Readonly<Record<StatutMarque, string>> = {
  prospect: 'À l’étude',
  active: 'Accord signé',
  terminee: 'Accord terminé',
};

export const ACCES_CODE: Readonly<Record<AccesAvantage, string>> = {
  inscrits: 'Toute personne inscrite',
  'sortie-comptee': 'Les personnes avec une sortie comptée',
};

export const ETAT_GAGNANT: Readonly<Record<StatutGagnant, string>> = {
  tire: 'À vérifier',
  verifie: 'Vérifié',
  accepte: 'A accepté',
  remis: 'Lot remis',
  ecarte: 'Écarté',
};

export const RAISON: Readonly<Record<RaisonEcart, string>> = {
  'non-admissible': 'ne peut pas participer',
  refus: 'a refusé',
  'sans-reponse': 'n’a pas répondu',
};

export function nomDuTirage(semaine: number): string {
  return semaine === TIRAGE_FINAL ? 'Tirage final' : `Semaine ${semaine}`;
}

/** « À confirmer », ou qui a confirmé et quel jour. */
export function etatDeConfirmation({
  confirmeLe,
  confirmePar,
}: {
  confirmeLe: string | null;
  confirmePar: 'marque' | 'equipe' | null;
}): string {
  if (confirmeLe === null) return 'À confirmer';
  return `Confirmé par ${confirmePar === 'marque' ? 'la marque' : 'l’équipe'} le ${formaterJour(confirmeLe, 'fr')}`;
}
