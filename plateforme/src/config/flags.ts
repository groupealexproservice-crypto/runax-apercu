/**
 * Drapeaux de fonctionnalité. Faux par défaut : seule une variable d'environnement
 * égale à « true » les active. Le paiement ne s'active qu'après l'accord écrit du coach.
 */
const actif = (valeur: string | undefined): boolean => valeur === 'true';

export const flags = {
  paiements: actif(import.meta.env.PAYMENTS_ENABLED),
  alex: actif(import.meta.env.ALEX_ENABLED),
  indexable: actif(import.meta.env.PUBLIC_INDEXABLE),
} as const;
