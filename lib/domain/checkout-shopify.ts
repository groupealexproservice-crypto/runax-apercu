/**
 * Checkout Shopify du coaching humain. Aucun appel réseau.
 * Tant que le produit reste en brouillon, que le plan mensuel n’est pas vérifié, ou que le drapeau est faux,
 * aucun lien de paiement n’est rendu. Le prix reste celui de lib/domain/taxes.ts.
 */

import { PRIX_ABONNEMENT_HT_CENTS } from './taxes';

type Env = Record<string, string | undefined>;

export const HANDLE_COACHING_SHOPIFY = 'benex-coaching-humain-personnalise';
export const PRIX_COACHING_SHOPIFY_CENTS = PRIX_ABONNEMENT_HT_CENTS;
/** Variante lue le 26 décembre 2026. Identifiant public de catalogue, pas un secret. */
export const VARIANTE_COACHING_SHOPIFY = '48496758489177';
export const DOMAINE_TECHNIQUE_SHOPIFY = 'ukgst1-rr.myshopify.com';

export interface CheckoutShopify {
  ouvert: boolean;
  url: string | null;
  raison: 'coupe' | 'domaine-manquant' | 'variante-manquante' | 'produit-brouillon' | 'plan-mensuel-manquant' | 'pret';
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
 * Le produit lu le 26 décembre 2026 est en brouillon, sans plan de vente : SHOPIFY_PRODUIT_PUBLIE et
 * SHOPIFY_PLAN_MENSUEL_VERIFIE doivent rester faux. Un panier au prix du coaching, sans plan mensuel, n’est pas un abonnement.
 */
export function checkoutShopify(env: Env): CheckoutShopify {
  if (!drapeau(env, 'SHOPIFY_CHECKOUT_ENABLED')) {
    return { ouvert: false, url: null, raison: 'coupe' };
  }
  if (!drapeau(env, 'SHOPIFY_PRODUIT_PUBLIE')) {
    return { ouvert: false, url: null, raison: 'produit-brouillon' };
  }
  if (!drapeau(env, 'SHOPIFY_PLAN_MENSUEL_VERIFIE')) {
    return { ouvert: false, url: null, raison: 'plan-mensuel-manquant' };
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

/** Noms des réglages qui empêchent d’ouvrir le checkout alors que le drapeau est vrai. */
export function reglagesCheckoutShopifyManquants(env: Env): string[] {
  if (!drapeau(env, 'SHOPIFY_CHECKOUT_ENABLED')) return [];
  const manquants: string[] = [];
  if (!drapeau(env, 'SHOPIFY_PRODUIT_PUBLIE')) manquants.push('SHOPIFY_PRODUIT_PUBLIE');
  if (!drapeau(env, 'SHOPIFY_PLAN_MENSUEL_VERIFIE')) manquants.push('SHOPIFY_PLAN_MENSUEL_VERIFIE');
  if (!domaineBoutiqueValide(texte(env, 'SHOPIFY_STORE_DOMAIN'))) manquants.push('SHOPIFY_STORE_DOMAIN');
  if (!varianteShopifyValide(texte(env, 'SHOPIFY_VARIANT_ID'))) manquants.push('SHOPIFY_VARIANT_ID');
  return manquants;
}
