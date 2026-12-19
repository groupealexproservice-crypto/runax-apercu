/**
 * Coaching humain à 35 $ CA par mois : règles du paiement, sans appel réseau.
 *
 * Tant que STRIPE_PAYMENTS_ENABLED n'est pas true, rien n'est exigé et aucun paiement n'est proposé.
 * S'il est true, les trois clés sont obligatoires : le serveur refuse de démarrer plutôt que d'afficher
 * un achat qui ne peut pas aboutir.
 */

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
  return CLES.filter((cle) => (env[cle]?.trim() ?? '') === '');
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
