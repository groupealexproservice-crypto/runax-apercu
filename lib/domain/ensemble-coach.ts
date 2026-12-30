/**
 * Vue d'ensemble des athlètes d'un coach : ce que chaque journal montre sur deux fenêtres de sept jours. Ni note, ni
 * classement entre athlètes ; un nombre que le coach ne peut pas lire en entier est absent ou dit incomplet. Fonctions pures.
 */
import { uneFois } from './comptage';
import { semainesDe, type SeanceSuivie, type SemaineSuivie } from './fenetres';

/** Jours de journal lus pour cette vue : de quoi dater la dernière sortie. Choix du produit. */
export const JOURS_ENSEMBLE = 28;

export interface EnsembleAthlete {
  /** Les sept derniers jours. */
  recente: SemaineSuivie;
  /** Vrai si le coach ne lit pas ces sept jours en entier : son suivi a commencé depuis. */
  incomplete: boolean;
  /** Les sept jours d'avant ; null si le coach ne les lit pas en entier. */
  precedente: SemaineSuivie | null;
  /** Jour de la dernière sortie lue ; null si les vingt-huit derniers jours n'en ont pas. */
  derniere: string | null;
}

/** `depuis` : jour où le suivi commence ; null si l'athlète partage aussi son journal d'avant. */
export function ensembleDe(
  sorties: readonly SeanceSuivie[],
  aujourdhui: string,
  depuis: string | null,
): EnsembleAthlete {
  const [precedente, recente] = semainesDe([...sorties], aujourdhui, 2) as [SemaineSuivie, SemaineSuivie];
  // Même règle que les alertes du coach : le jour où le suivi commence n'est pas lu en entier.
  const entiere = ({ debutExclus }: SemaineSuivie) => depuis === null || debutExclus >= depuis;
  const dates = uneFois([...sorties]).map(({ date }) => date);
  return {
    recente,
    incomplete: !entiere(recente),
    precedente: entiere(precedente) ? precedente : null,
    derniere: dates.sort().at(-1) ?? null,
  };
}

/** Une ligne de la vue d'ensemble, dans l'ordre de la page : d'abord les alertes à examiner, puis l'ordre alphabétique. */
export function parAlertePuisNom(
  a: { alertes: number; pseudo: string },
  b: { alertes: number; pseudo: string },
): number {
  return Number(b.alertes > 0) - Number(a.alertes > 0) || a.pseudo.localeCompare(b.pseudo, 'fr');
}
