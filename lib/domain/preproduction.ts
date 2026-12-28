/**
 * Garde-fous de préproduction. Aucun appel réseau.
 * En essai, le site ne doit ni s’indexer, ni encaisser, ni servir runax.ca.
 */

import { normaliserHote } from './hotes';

type Env = Record<string, string | undefined>;

const HOTES_PRODUCTION = new Set(['runax.ca', 'www.runax.ca']);

function texte(env: Env, nom: string): string {
  return (env[nom] ?? '').trim();
}

function drapeau(env: Env, nom: string): boolean {
  return texte(env, nom).toLowerCase() === 'true';
}

function environnement(env: Env): string {
  return texte(env, 'RUNAX_ENVIRONNEMENT').toLowerCase() || 'developpement';
}

export function estPreproduction(env: Env): boolean {
  return environnement(env) === 'essai' || drapeau(env, 'RUNAX_PREPRODUCTION');
}

function hotePublic(env: Env): string | null {
  const brut = texte(env, 'NEXT_PUBLIC_SITE_URL');
  if (brut === '') return null;
  try {
    return normaliserHote(new URL(brut).hostname);
  } catch {
    return null;
  }
}

/** Raisons de refuser le démarrage. Vide si la préproduction est cohérente, ou si l’on n’y est pas. */
export function refusPreproduction(env: Env): string[] {
  if (!estPreproduction(env)) return [];
  const refus: string[] = [];
  if (environnement(env) === 'production') {
    refus.push('RUNAX_ENVIRONNEMENT=production est incompatible avec la préproduction.');
  }
  if (drapeau(env, 'NEXT_PUBLIC_INDEXABLE')) {
    refus.push('NEXT_PUBLIC_INDEXABLE doit rester faux en préproduction.');
  }
  if (drapeau(env, 'STRIPE_PAYMENTS_ENABLED')) {
    refus.push('STRIPE_PAYMENTS_ENABLED doit rester faux en préproduction.');
  }
  if (drapeau(env, 'SHOPIFY_CHECKOUT_ENABLED')) {
    refus.push('SHOPIFY_CHECKOUT_ENABLED doit rester faux en préproduction.');
  }
  if (drapeau(env, 'SHOPIFY_PRODUIT_PUBLIE')) {
    refus.push('SHOPIFY_PRODUIT_PUBLIE doit rester faux tant que le produit Shopify est en brouillon.');
  }
  if (drapeau(env, 'SHOPIFY_PLAN_MENSUEL_VERIFIE')) {
    refus.push('SHOPIFY_PLAN_MENSUEL_VERIFIE doit rester faux : aucun plan mensuel Shopify n’est vérifié.');
  }
  const hote = hotePublic(env);
  if (hote !== null && HOTES_PRODUCTION.has(hote)) {
    refus.push('NEXT_PUBLIC_SITE_URL ne doit pas désigner runax.ca en préproduction.');
  }
  return refus;
}
