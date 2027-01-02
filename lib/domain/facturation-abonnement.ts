/**
 * Facturation d'abonnement : prorata, facture, remboursement, relance. Montants en cents entiers.
 * Aucun montant n'est inventé : une facture n'existe que si un avis de paiement l'a enregistrée.
 */

import { offreDuCatalogue, rangOffre, type CodeOffre } from './catalogue-offres';
import { calculerTaxesQuebec, type DetailTaxes } from './taxes';

export const STATUTS_FACTURE = ['ouverte', 'payee', 'impayee', 'annulee', 'remboursee'] as const;
export type StatutFacture = (typeof STATUTS_FACTURE)[number];

export interface ProrataChangement {
  de: CodeOffre;
  vers: CodeOffre;
  joursRestants: number;
  joursPeriode: number;
  creditHtCents: number;
  debitHtCents: number;
  netHtCents: number;
  taxes: DetailTaxes;
}

/**
 * Prorata linéaire sur la période en cours. Un jour restant compte pour une fraction de chaque offre.
 * Un passage vers une offre moins chère donne un crédit net négatif (avoir), jamais un remboursement inventé.
 */
export function calculerProrata(entree: {
  de: CodeOffre;
  vers: CodeOffre;
  joursRestants: number;
  joursPeriode: number;
}): ProrataChangement {
  const { de, vers, joursRestants, joursPeriode } = entree;
  if (!Number.isInteger(joursRestants) || !Number.isInteger(joursPeriode) || joursPeriode <= 0) {
    throw new RangeError('La période de prorata doit être un nombre entier de jours positif.');
  }
  if (joursRestants < 0 || joursRestants > joursPeriode) {
    throw new RangeError('Les jours restants doivent tenir dans la période.');
  }
  const creditHtCents = Math.round((offreDuCatalogue(de).prixHtCents * joursRestants) / joursPeriode);
  const debitHtCents = Math.round((offreDuCatalogue(vers).prixHtCents * joursRestants) / joursPeriode);
  const netHtCents = debitHtCents - creditHtCents;
  return {
    de,
    vers,
    joursRestants,
    joursPeriode,
    creditHtCents,
    debitHtCents,
    netHtCents,
    taxes: calculerTaxesQuebec(Math.max(0, netHtCents)),
  };
}

export function changementEstMontee(de: CodeOffre, vers: CodeOffre): boolean {
  return rangOffre(vers) > rangOffre(de);
}

/** Relance après un paiement refusé : trois avis, puis l'abonnement reste impayé. */
export const RELANCES_MAX = 3;

export function prochaineRelance(tentatives: number): { rang: number; epuisee: boolean } {
  if (!Number.isInteger(tentatives) || tentatives < 0) {
    throw new RangeError('Le nombre de relances doit être un entier positif ou nul.');
  }
  if (tentatives >= RELANCES_MAX) return { rang: tentatives, epuisee: true };
  return { rang: tentatives + 1, epuisee: false };
}

export interface TotauxRevenus {
  facturesPayees: number;
  htCents: number;
  tpsCents: number;
  tvqCents: number;
  ttcCents: number;
  rembourseCents: number;
  netTtcCents: number;
}

/** Totaux à partir des seules factures et remboursements déjà enregistrés. Vide = zéros, jamais un exemple. */
export function totauxRevenus(
  factures: readonly { statut: StatutFacture; htCents: number; tpsCents: number; tvqCents: number; ttcCents: number }[],
  remboursements: readonly { montantCents: number }[],
): TotauxRevenus {
  const payees = factures.filter((f) => f.statut === 'payee' || f.statut === 'remboursee');
  const htCents = payees.reduce((s, f) => s + f.htCents, 0);
  const tpsCents = payees.reduce((s, f) => s + f.tpsCents, 0);
  const tvqCents = payees.reduce((s, f) => s + f.tvqCents, 0);
  const ttcCents = payees.reduce((s, f) => s + f.ttcCents, 0);
  const rembourseCents = remboursements.reduce((s, r) => s + r.montantCents, 0);
  return {
    facturesPayees: payees.length,
    htCents,
    tpsCents,
    tvqCents,
    ttcCents,
    rembourseCents,
    netTtcCents: ttcCents - rembourseCents,
  };
}
