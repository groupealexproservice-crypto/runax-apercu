/**
 * Paiement du coaching humain (prix : lib/domain/taxes.ts) : règles, sans appel réseau.
 *
 * Tant que STRIPE_PAYMENTS_ENABLED n'est pas true, rien n'est exigé et aucun paiement n'est proposé.
 * S'il est true, les trois clés sont obligatoires : le serveur refuse de démarrer plutôt que d'afficher
 * un achat qui ne peut pas aboutir.
 */

import { prixMensuelStripe, secretStripe, secretWebhookStripe } from './cles-stripe';

type Env = Record<string, string | undefined>;

export const STATUTS_ABONNEMENT = ['aucun', 'incomplet', 'actif', 'impaye', 'resilie'] as const;
export type StatutAbonnement = (typeof STATUTS_ABONNEMENT)[number];

const CLES = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_PRICE_ID_MONTHLY'] as const;

function actif(env: Env): boolean {
  return (env.STRIPE_PAYMENTS_ENABLED ?? '').trim().toLowerCase() === 'true';
}

/** Noms des clés absentes quand le paiement est demandé. Vide si le paiement reste coupé. */
export function clesPaiementManquantes(env: Env): string[] {
  if (!actif(env)) return [];
  const presentes = {
    STRIPE_SECRET_KEY: secretStripe(env),
    STRIPE_WEBHOOK_SECRET: secretWebhookStripe(env),
    STRIPE_PRICE_ID_MONTHLY: prixMensuelStripe(env),
  };
  return CLES.filter((cle) => presentes[cle] === undefined);
}

/** Vrai seulement quand le paiement est demandé et que les trois clés sont posées. */
export function paiementPret(env: Env): boolean {
  return actif(env) && clesPaiementManquantes(env).length === 0;
}

/**
 * Traduit le statut d'abonnement Stripe vers le nôtre. Null : événement ignoré, l'état local ne change pas.
 * `trialing` compte comme actif : le coaching est ouvert. `paused` et `incomplete` ne l'ouvrent pas.
 */
export function statutDepuisStripe(statut: string): StatutAbonnement | null {
  switch (statut) {
    case 'active':
    case 'trialing':
      return 'actif';
    case 'past_due':
    case 'unpaid':
      return 'impaye';
    case 'canceled':
    case 'incomplete_expired':
      return 'resilie';
    case 'incomplete':
    case 'paused':
      return 'incomplet';
    default:
      return null;
  }
}

/**
 * Statut local après un événement Stripe. Null : l'événement est noté, l'abonnement ne change pas.
 * `checkout.session.completed` n'ouvre le coaching que si le paiement de la session est reçu.
 */
export function statutApresEvenement(type: string, statutObjet: string | null): StatutAbonnement | null {
  switch (type) {
    case 'checkout.session.completed':
      return statutObjet === 'paid' || statutObjet === 'no_payment_required' ? 'actif' : 'incomplet';
    case 'customer.subscription.deleted':
      return 'resilie';
    case 'invoice.payment_failed':
      return 'impaye';
    case 'invoice.paid':
    case 'invoice.payment_succeeded':
      return 'actif';
    case 'customer.subscription.updated':
    case 'customer.subscription.created':
      return statutObjet === null ? null : statutDepuisStripe(statutObjet);
    default:
      return null;
  }
}

export interface EvenementPaiementLu {
  id: string;
  type: string;
  usagerId: string | null;
  clientStripe: string | null;
  abonnementStripe: string | null;
  /** Statut Stripe ou `payment_status` d'une session. */
  statutObjet: string | null;
  /** Horodatage Stripe (`created`), en secondes. Null si l'événement n'en porte pas. */
  creeLe: number | null;
}

function texte(valeur: unknown): string | null {
  return typeof valeur === 'string' && valeur.trim() !== '' ? valeur : null;
}

function metaUsager(objet: Record<string, unknown>): string | null {
  const meta = objet.metadata;
  if (meta === null || typeof meta !== 'object') return null;
  return texte((meta as Record<string, unknown>).usagerId);
}

/** Lit l'identifiant, le compte et le statut utiles d'un événement Stripe. Null si la forme ne permet pas l'idempotence. */
export function lireEvenementStripe(brut: unknown): EvenementPaiementLu | null {
  if (brut === null || typeof brut !== 'object') return null;
  const evenement = brut as Record<string, unknown>;
  const id = texte(evenement.id);
  const type = texte(evenement.type);
  const data = evenement.data;
  if (id === null || type === null || data === null || typeof data !== 'object') return null;
  const objet = (data as Record<string, unknown>).object;
  if (objet === null || typeof objet !== 'object') return null;
  const ligne = objet as Record<string, unknown>;
  const cree = evenement.created;
  const creeLe = typeof cree === 'number' && Number.isInteger(cree) && cree > 0 ? cree : null;
  const usagerId = metaUsager(ligne);
  const base = { id, type, usagerId, creeLe };
  if (type === 'checkout.session.completed') {
    return {
      ...base,
      clientStripe: texte(ligne.customer),
      abonnementStripe: texte(ligne.subscription),
      statutObjet: texte(ligne.payment_status),
    };
  }
  if (type === 'invoice.payment_failed') {
    return {
      ...base,
      clientStripe: texte(ligne.customer),
      abonnementStripe: texte(ligne.subscription),
      statutObjet: null,
    };
  }
  if (type.startsWith('customer.subscription.')) {
    return {
      ...base,
      clientStripe: texte(ligne.customer),
      abonnementStripe: texte(ligne.id),
      statutObjet: texte(ligne.status),
    };
  }
  if (type === 'invoice.paid' || type === 'invoice.payment_succeeded') {
    return {
      ...base,
      clientStripe: texte(ligne.customer),
      abonnementStripe: texte(ligne.subscription),
      statutObjet: texte(ligne.status) ?? 'paid',
    };
  }
  if (type === 'charge.refunded') {
    return {
      ...base,
      clientStripe: texte(ligne.customer),
      abonnementStripe: null,
      statutObjet: texte(ligne.status),
    };
  }
  return { ...base, clientStripe: texte(ligne.customer), abonnementStripe: null, statutObjet: null };
}
