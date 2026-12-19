/**
 * Clubs, challenges et événements. Les classements ne lisent que des sorties explicitement partagées.
 * Aucun membre ni aucun rang n'est inventé.
 */

import { echec, nettoyerTexte, reussi, type Resultat } from './validation';

export const NOM_SOCIAL_MAX = 80;
export const DESCRIPTION_SOCIALE_MAX = 500;

export interface SortieClassement {
  auteurId: string;
  date: string;
  distanceM: number;
  partage: 'prive' | 'membres';
  masquee: boolean;
}

export interface RangDistance {
  usagerId: string;
  distanceM: number;
  sorties: number;
}

export function validerNomSocial(brut: string, champ: string): Resultat<string> {
  const nom = nettoyerTexte(brut);
  if (nom.length < 3 || nom.length > NOM_SOCIAL_MAX) {
    return echec([{ champ, message: `Indiquez un nom de 3 à ${NOM_SOCIAL_MAX} caractères.` }]);
  }
  return reussi(nom);
}

export function validerDescriptionSociale(brut: string): Resultat<string> {
  const description = nettoyerTexte(brut);
  if (description.length > DESCRIPTION_SOCIALE_MAX) {
    return echec([{ champ: 'description', message: `La description tient en ${DESCRIPTION_SOCIALE_MAX} caractères.` }]);
  }
  return reussi(description);
}

/**
 * Distance partagée par membre, sur la période demandée.
 * Une sortie privée, masquée, ou d'une personne hors de la liste, n'entre jamais dans le classement.
 */
export function classementDistance(
  membres: readonly string[],
  sorties: readonly SortieClassement[],
  debut: string,
  fin: string,
): RangDistance[] {
  const autorises = new Set(membres);
  const totaux = new Map<string, RangDistance>();
  for (const sortie of sorties) {
    if (sortie.partage !== 'membres' || sortie.masquee) continue;
    if (!autorises.has(sortie.auteurId)) continue;
    if (sortie.date < debut || sortie.date > fin) continue;
    const actuel = totaux.get(sortie.auteurId) ?? { usagerId: sortie.auteurId, distanceM: 0, sorties: 0 };
    actuel.distanceM += sortie.distanceM;
    actuel.sorties += 1;
    totaux.set(sortie.auteurId, actuel);
  }
  return [...totaux.values()].sort((a, b) => b.distanceM - a.distanceM || a.usagerId.localeCompare(b.usagerId));
}
