import { ErreurApi, type CauseEchec } from '../api/client';
import type { TextesMobile } from '../i18n/textes';

export type EtatLecture<T> =
  | { statut: 'chargement' }
  | { statut: 'vide'; message: string }
  | { statut: 'pret'; donnees: T }
  | { statut: 'erreur'; cause: CauseEchec; message: string };

export function messagePourCause(cause: CauseEchec, t: TextesMobile): string {
  switch (cause) {
    case 'hors-ligne':
      return t.etats.horsLigne;
    case 'contrat-manquant':
      return t.etats.contratManquant;
    case 'session':
      return t.etats.sessionExpiree;
    case 'identifiants':
      return t.etats.identifiants;
    case 'code':
      return t.etats.codeRefuse;
    case 'limite':
      return t.etats.tropDessais;
    case 'serveur':
    case 'reponse':
      return t.etats.serveur;
  }
}

export function etatDepuisErreur(erreur: unknown, t: TextesMobile): EtatLecture<never> {
  if (erreur instanceof ErreurApi) {
    return { statut: 'erreur', cause: erreur.causeEchec, message: messagePourCause(erreur.causeEchec, t) };
  }
  return { statut: 'erreur', cause: 'serveur', message: t.etats.serveur };
}

export function etatJournal(
  sorties: readonly unknown[],
  t: TextesMobile,
): EtatLecture<{ sorties: readonly unknown[] }> {
  if (sorties.length === 0) return { statut: 'vide', message: t.journal.vide };
  return { statut: 'pret', donnees: { sorties } };
}

export function etatCalendrier(
  entrees: readonly unknown[],
  t: TextesMobile,
): EtatLecture<{ entrees: readonly unknown[] }> {
  if (entrees.length === 0) return { statut: 'vide', message: t.calendrier.vide };
  return { statut: 'pret', donnees: { entrees } };
}

export function etatAujourdhui(
  tableau: { seanceDuJour: unknown; volume7j: unknown },
  t: TextesMobile,
): EtatLecture<typeof tableau> {
  if (tableau.seanceDuJour === null && tableau.volume7j === null) {
    return { statut: 'vide', message: t.aujourdhui.aucuneSeance };
  }
  return { statut: 'pret', donnees: tableau };
}
