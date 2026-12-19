/**
 * Messagerie Athlète ↔ Coach. Le fil est le couple (athlète, coach).
 * Seul l'athlète, le coach de ce fil, ou un administrateur autorisé, peut le lire ou y écrire.
 */

import { echec, nettoyerTexte, reussi, type Resultat } from './validation';

export const MESSAGE_MAX = 2000;

export function validerMessage(brut: string): Resultat<string> {
  const texte = nettoyerTexte(brut, true);
  if (texte === '') return echec([{ champ: 'texte', message: 'Écrivez un message.' }]);
  if ([...texte].length > MESSAGE_MAX) {
    return echec([{ champ: 'texte', message: `Le message ne doit pas dépasser ${MESSAGE_MAX} caractères.` }]);
  }
  return reussi(texte);
}

export function peutLireFil(lecteurId: string, athleteId: string, coachId: string, estAdmin: boolean): boolean {
  return estAdmin || lecteurId === athleteId || lecteurId === coachId;
}

/** L'écriture suit la lecture. Hors administration, l'affectation doit être active. */
export function peutEcrireFil(
  lecteurId: string,
  athleteId: string,
  coachId: string,
  estAdmin: boolean,
  affectationActive: boolean,
): boolean {
  if (!peutLireFil(lecteurId, athleteId, coachId, estAdmin)) return false;
  return estAdmin || affectationActive;
}
