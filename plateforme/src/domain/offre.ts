import { calculerTaxes } from './taxes';

/** L'offre unique de BENEX ATHLETIC. Toute autre offre est « à confirmer » et n'est pas affichée. */
export const abonnement = {
  id: 'abonnement-mensuel',
  htCents: 3500,
  devise: 'CAD',
  periode: 'mois',
  disciplines: ['piste', 'route', 'trail'],
  disciplinesIncluses: 1,
} as const;

export const detailQuebec = calculerTaxes(abonnement.htCents, 'CA-QC');
