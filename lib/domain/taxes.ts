/**
 * Taxes de vente. Montants en cents entiers pour éviter les erreurs d'arrondi.
 * Québec : TPS 5 % ; TVQ 9,975 % calculée sur le prix HT (sans la TPS).
 * Les autres provinces ne sont pas encore décidées : elles ne sont jamais calculées ici.
 */

export const TAUX_TPS = 0.05;
export const TAUX_TVQ = 0.09975;

/** Abonnement unique : 35 $ CA HT par mois. */
export const PRIX_ABONNEMENT_HT_CENTS = 3500;

export interface DetailTaxes {
  htCents: number;
  tpsCents: number;
  tvqCents: number;
  ttcCents: number;
}

export function calculerTaxesQuebec(htCents: number): DetailTaxes {
  if (!Number.isInteger(htCents) || htCents < 0) {
    throw new RangeError('Le montant HT doit être un entier de cents positif ou nul.');
  }
  const tpsCents = Math.round(htCents * TAUX_TPS);
  const tvqCents = Math.round(htCents * TAUX_TVQ);
  return { htCents, tpsCents, tvqCents, ttcCents: htCents + tpsCents + tvqCents };
}

/** « 40,24 $ » (format québécois). */
export function formaterMontant(cents: number): string {
  const signe = cents < 0 ? '-' : '';
  const absolu = Math.abs(cents);
  const dollars = Math.floor(absolu / 100);
  const reste = String(absolu % 100).padStart(2, '0');
  const groupes = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${signe}${groupes},${reste} $`;
}
