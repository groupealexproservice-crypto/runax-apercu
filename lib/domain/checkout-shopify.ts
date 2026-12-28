/**
 * Checkout Shopify du coaching humain. Aucun appel réseau.
 * Cette version n’autorise aucun achat, même avec tous les réglages présents.
 * Le prix reste celui de lib/domain/taxes.ts. La future ouverture exige une implémentation distincte.
 */

import { PRIX_ABONNEMENT_HT_CENTS } from './taxes';

type Env = Record<string, string | undefined>;

/** Identifiant du produit dans la boutique, jamais affiché : il ne suit pas le nom de la plateforme. */
export const HANDLE_COACHING_SHOPIFY = 'benex-coaching-humain-personnalise';
export const PRIX_COACHING_SHOPIFY_CENTS = PRIX_ABONNEMENT_HT_CENTS;
/** Variante lue le 26 décembre 2026. Identifiant public de catalogue, pas un secret. */
export const VARIANTE_COACHING_SHOPIFY = '48496758489177';
export const DOMAINE_TECHNIQUE_SHOPIFY = 'ukgst1-rr.myshopify.com';

export interface CheckoutShopify {
  ouvert: false;
  url: null;
  raison:
    | 'coupe'
    | 'domaine-manquant'
    | 'variante-manquante'
    | 'produit-brouillon'
    | 'plan-mensuel-manquant'
    | 'activation-interdite';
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
 * Diagnostic des réglages préparatoires, sans créer d’adresse de paiement.
 * Un booléen de vérification ne transporte pas de plan de vente, et un panier de variante
 * sans plan ne constitue pas un abonnement récurrent. Même complet, le réglage n'autorise
 * ni achat ni droit d’accès : une évolution distincte, autorisée et testée, est nécessaire.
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
    ouvert: false,
    url: null,
    raison: 'activation-interdite',
  };
}

/** Noms des réglages préparatoires manquants. Une liste vide ne signifie pas que le checkout est ouvert. */
export function reglagesCheckoutShopifyManquants(env: Env): string[] {
  if (!drapeau(env, 'SHOPIFY_CHECKOUT_ENABLED')) return [];
  const manquants: string[] = [];
  if (!drapeau(env, 'SHOPIFY_PRODUIT_PUBLIE')) manquants.push('SHOPIFY_PRODUIT_PUBLIE');
  if (!drapeau(env, 'SHOPIFY_PLAN_MENSUEL_VERIFIE')) manquants.push('SHOPIFY_PLAN_MENSUEL_VERIFIE');
  if (!domaineBoutiqueValide(texte(env, 'SHOPIFY_STORE_DOMAIN'))) manquants.push('SHOPIFY_STORE_DOMAIN');
  if (!varianteShopifyValide(texte(env, 'SHOPIFY_VARIANT_ID'))) manquants.push('SHOPIFY_VARIANT_ID');
  return manquants;
}
