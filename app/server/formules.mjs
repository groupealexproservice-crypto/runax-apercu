// Formules de coaching BENEX ATHLETIC et nom affiché du coach humain.
// Tarifs alignés sur runax.ca : Plan 49 $, Suivi avancé 109 $, Complet 199 $ CA par mois, taxes applicables en sus
// (montants dans config/offres.json, jamais codés en dur ici).

/** Formules de coaching, de la plus complète à la plus simple (ordre de priorité d'un panier mixte). */
export const FORMULES = ['complet', 'suivi', 'plan', 'personnalise'];
/** Anciens identifiants (deux formules) encore acceptés : formule1 = Suivi avancé, formule2 = Complet. */
export const FORMULES_ANCIENNES = { formule1: 'suivi', formule2: 'complet' };
export const COACH_NOM_DEFAUT = 'Coach BENEX ATHLETIC';

/** Nom affiché du coach humain : jamais « Alex » (l'assistant IA de BENEX ATHLETIC). */
export function nomCoach(v) {
  const nom = String(v || '').trim().slice(0, 40);
  if (!nom || /\balex\b/i.test(nom)) return COACH_NOM_DEFAUT;
  return nom;
}

