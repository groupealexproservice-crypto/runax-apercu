/**
 * Messagerie Athlète ↔ Coach. Le fil est le couple (athlète, coach).
 * Seul l'athlète, le coach de ce fil, ou un administrateur autorisé, peut le lire ou y écrire.
 */

import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';
import { libelleAlerte, type CodeAlerte } from './pilotage';
import { echec, nettoyerTexte, reussi, type Resultat } from './validation';

/** Qui a écrit un message, vu du fil : l'athlète, le coach, ou l'équipe (une personne autorisée hors du couple). */
export type AuteurMessage = 'athlete' | 'coach' | 'equipe';

export function auteurDuMessage(auteurId: string, athleteId: string, coachId: string): AuteurMessage {
  if (auteurId === athleteId) return 'athlete';
  if (auteurId === coachId) return 'coach';
  return 'equipe';
}

/** Nom affiché pour un message de l'équipe : jamais le pseudo de la personne, qui parle au nom du site. */
export function nomEquipe(langue: Locale): string {
  return langue === 'en' ? `${MARQUE} team` : `Équipe ${MARQUE}`;
}

/**
 * Texte d'un message automatique (alerte confirmée par le coach), dans la langue de la page. Le texte gardé est celui de
 * l'envoi, en français avec les chiffres du jour ; en anglais, la règle qui a ouvert l'alerte le remplace
 * (libelleAlerte), suivie de la même phrase.
 */
export function texteMessageAutomatique(code: CodeAlerte, texteGarde: string, langue: Locale): string {
  if (langue === 'fr') return texteGarde;
  return `${libelleAlerte({ code, detail: '' }, langue)} The coach confirms the alert. The programme is not changed.`;
}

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
