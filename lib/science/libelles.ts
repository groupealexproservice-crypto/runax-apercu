/**
 * Libellés d’interface des quatre états du contrat scientifique.
 * Une indisponibilité n’est jamais masquée par un zéro ou un score artificiel.
 */

import type { Locale } from '@/lib/i18n/locales';
import { formaterEntier } from '@/lib/domain/formats';
import type { EtatLecture } from './contrat';

export type Confiance = 'insuffisante' | 'moyenne' | 'elevee';

const CONFIANCES: Record<Confiance, Record<Locale, string>> = {
  insuffisante: { fr: 'insuffisante', en: 'insufficient' },
  moyenne: { fr: 'moyenne', en: 'moderate' },
  elevee: { fr: 'élevée', en: 'high' },
};

/** Niveau de confiance dans la langue de la page, jamais son code. */
export function libelleConfiance(confiance: Confiance, langue: Locale): string {
  return CONFIANCES[confiance][langue];
}

const ETATS: Record<EtatLecture, Record<Locale, string>> = {
  vide: { fr: 'vide', en: 'empty' },
  indisponible: { fr: 'indisponible', en: 'unavailable' },
  partielle: { fr: 'partielle', en: 'partial' },
  complete: { fr: 'complète', en: 'complete' },
};

/** État d'une lecture dans la langue de la page, jamais son code. */
export function libelleEtat(etat: EtatLecture, langue: Locale): string {
  return ETATS[etat][langue];
}

export function libelleChargeEtat(valeur: number | null, etat: EtatLecture, langue: Locale): string {
  if (etat === 'vide') return langue === 'fr' ? 'aucune séance enregistrée' : 'no logged session';
  if (etat === 'indisponible' || valeur === null) {
    return langue === 'fr' ? 'charge indisponible' : 'load unavailable';
  }
  const charge = formaterEntier(valeur, langue);
  if (etat === 'partielle') {
    return langue === 'fr' ? `${charge} (charge partielle connue)` : `${charge} (known partial load)`;
  }
  return charge;
}

export function libelleScoreEtat(
  valeur: number | null,
  etat: EtatLecture,
  confiance: Confiance,
  langue: Locale,
): string {
  if (etat === 'vide') {
    return langue === 'fr'
      ? 'Score vide : aucune course autorisée sur 28 jours.'
      : 'Empty score: no authorized run over 28 days.';
  }
  if (etat !== 'complete' || valeur === null) {
    return langue === 'fr'
      ? 'Score indisponible : journal trop court ou donnée manquante. Aucun score artificiel n’est affiché.'
      : 'Score unavailable: log too short or missing data. No artificial score is shown.';
  }
  return langue === 'fr'
    ? `Score estimé : ${valeur}/100. Confiance : ${libelleConfiance(confiance, langue)}.`
    : `Estimated score: ${valeur}/100. Confidence: ${libelleConfiance(confiance, langue)}.`;
}

export function libelleChargeSemaine(valeur: number | null, etat: EtatLecture, langue: Locale): string {
  return libelleChargeEtat(valeur, etat, langue);
}
