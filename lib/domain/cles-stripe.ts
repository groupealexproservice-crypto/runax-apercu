/**
 * Lecture des clés Stripe. Préfixe officiel RUNAX_STRIPE_* ; les anciens noms STRIPE_* restent
 * acceptés pour le coaching déjà en place. Aucune valeur n'est écrite dans le dépôt.
 */

type Env = Record<string, string | undefined>;

function texte(env: Env, nom: string): string | undefined {
  const valeur = env[nom]?.trim();
  return valeur ? valeur : undefined;
}

function premiere(env: Env, noms: readonly string[]): string | undefined {
  for (const nom of noms) {
    const valeur = texte(env, nom);
    if (valeur !== undefined) return valeur;
  }
  return undefined;
}

export function secretStripe(env: Env): string | undefined {
  return premiere(env, ['RUNAX_STRIPE_SECRET_KEY', 'STRIPE_SECRET_KEY']);
}

export function secretWebhookStripe(env: Env): string | undefined {
  return premiere(env, ['RUNAX_STRIPE_WEBHOOK_SECRET', 'STRIPE_WEBHOOK_SECRET']);
}

export function prixMensuelStripe(env: Env): string | undefined {
  return premiere(env, [
    'RUNAX_STRIPE_PRICE_ID_HUMAN_COACH',
    'RUNAX_STRIPE_PRICE_ID_MONTHLY',
    'STRIPE_PRICE_ID_MONTHLY',
  ]);
}

export function prixOffreStripe(env: Env, code: 'plus' | 'performance' | 'human-coach'): string | undefined {
  if (code === 'plus') return premiere(env, ['RUNAX_STRIPE_PRICE_ID_PLUS']);
  if (code === 'performance') return premiere(env, ['RUNAX_STRIPE_PRICE_ID_PERFORMANCE']);
  return prixMensuelStripe(env);
}

/** Une clé live n'a pas sa place tant que les paiements restent fermés, ni dans cette livraison de test. */
export function cleStripeLivePresente(env: Env): boolean {
  const candidats = [
    env.RUNAX_STRIPE_SECRET_KEY,
    env.STRIPE_SECRET_KEY,
    env.RUNAX_STRIPE_PUBLISHABLE_KEY,
    env.STRIPE_PUBLISHABLE_KEY,
  ];
  return candidats.some(
    (valeur) => (valeur ?? '').trim().startsWith('sk_live_') || (valeur ?? '').trim().startsWith('pk_live_'),
  );
}

export function paiementsStripeDemandes(env: Env): boolean {
  return (env.STRIPE_PAYMENTS_ENABLED ?? '').trim().toLowerCase() === 'true';
}
