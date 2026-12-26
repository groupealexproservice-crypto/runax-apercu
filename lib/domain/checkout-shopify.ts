/**
 * Checkout Shopify du coaching humain. Aucun appel réseau.
 * Tant que le produit reste en brouillon, ou que le drapeau est faux, aucun lien de paiement n’est rendu.
 * Le prix reste celui de lib/domain/taxes.ts.
 */

import { PRIX_ABONNEMENT_HT_CENTS } from './taxes';

type Env = Record<string, string | undefined>;

export const HANDLE_COACHING_SHOPIFY = 'benex-coaching-humain-personnalise';
export const PRIX_COACHING_SHOPIFY_CENTS = PRIX_ABONNEMENT_HT_CENTS;

export interface CheckoutShopify {
  ouvert: boolean;
  url: string | null;
  raison: 'coupe' | 'domaine-manquant' | 'variante-manquante' | 'produit-brouillon' | 'pret';
}

function texte(env: Env, nom: string): string {
  return (env[nom] ?? '').trim();
}

function drapeau(env: Env, nom: string): boolean {
  return texte(env, nom).toLowerCase() === 'true';
}

/** Domaine de boutique seulement : pas de chemin, pas d’identifiant. */
export function domaineBoutiqueValide(domaine: string): boolean {
  return /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(domaine) && !domaine.includes('/') && !domaine.includes(':');
}

export function varianteShopifyValide(variante: string): boolean {
  return /^[1-9][0-9]{5,20}$/.test(variante);
}

/**
 * Adresse du panier Shopify. Null si le checkout ne doit pas s’ouvrir.
 * Le produit lu le 26 décembre 2026 est en brouillon : SHOPIFY_PRODUIT_PUBLIE doit rester faux.
 */
export function checkoutShopify(env: Env): CheckoutShopify {
  if (!drapeau(env, 'SHOPIFY_CHECKOUT_ENABLED')) {
    return { ouvert: false, url: null, raison: 'coupe' };
  }
  if (!drapeau(env, 'SHOPIFY_PRODUIT_PUBLIE')) {
    return { ouvert: false, url: null, raison: 'produit-brouillon' };
  }
  const domaine = texte(env, 'SHOPIFY_STORE_DOMAIN');
  if (!domaineBoutiqueValide(domaine)) {
    return { ouvert: false, url: null, raison: 'domaine-manquant' };
  }
  const variante = texte(env, 'SHOPIFY_VARIANT_ID');
  if (!varianteShopifyValide(variante)) {
    return { ouvert: false, url: null, raison: 'variante-manquante' };
  }
  return {
    ouvert: true,
    url: `https://${domaine}/cart/${variante}:1`,
    raison: 'pret',
  };
}
