/**
 * Offre commerciale unique du coaching humain. Aucun appel réseau, aucun encaissement.
 * Le prix vient de lib/domain/taxes.ts. Stripe et Shopify restent fermés tant que leurs drapeaux le sont.
 */

import { checkoutShopify, HANDLE_COACHING_SHOPIFY, type CheckoutShopify } from './checkout-shopify';
import { paiementPret } from './paiement';
import { calculerTaxesQuebec, PRIX_ABONNEMENT_HT_CENTS, type DetailTaxes } from './taxes';

type Env = Record<string, string | undefined>;

export const CYCLE_COACHING = 'mensuel' as const;
export const DEVISE_COACHING = 'CAD' as const;

export interface OffreCoaching {
  nom: 'coaching-humain';
  cycle: typeof CYCLE_COACHING;
  devise: typeof DEVISE_COACHING;
  prixHtCents: number;
  taxesQuebec: DetailTaxes;
  handleShopify: string;
  stripeOuvert: boolean;
  shopify: CheckoutShopify;
  encaissementPossible: boolean;
}

export function offreCoaching(env: Env = {}): OffreCoaching {
  const shopify = checkoutShopify(env);
  const stripeOuvert = paiementPret(env);
  return {
    nom: 'coaching-humain',
    cycle: CYCLE_COACHING,
    devise: DEVISE_COACHING,
    prixHtCents: PRIX_ABONNEMENT_HT_CENTS,
    taxesQuebec: calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS),
    handleShopify: HANDLE_COACHING_SHOPIFY,
    stripeOuvert,
    shopify,
    encaissementPossible: stripeOuvert || shopify.ouvert,
  };
}
