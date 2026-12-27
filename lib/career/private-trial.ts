/** Prototype explicitement fermé hors des deux serveurs de test déjà isolés. Aucun drapeau de production. */
export function careerTrialEnvironment(env: Readonly<Record<string, string | undefined>>): boolean {
  return (
    (env.RUNAX_ENVIRONNEMENT === undefined || env.RUNAX_ENVIRONNEMENT === 'essai') &&
    (env.RUNAX_DATA_DIR === '.donnees-e2e' || env.RUNAX_DATA_DIR === '.donnees-e2e/langues') &&
    env.RUNAX_COURRIEL_MODE === 'smtp' &&
    env.RUNAX_SMTP_HOTE === '127.0.0.1' &&
    env.RUNAX_SMTP_PORT === '2525' &&
    env.RUNAX_SMTP_SECURITE === 'aucune' &&
    env.RUNAX_COURRIEL_DOMAINES_AUTORISES === 'example.test' &&
    (env.NEXT_PUBLIC_INDEXABLE === undefined || env.NEXT_PUBLIC_INDEXABLE === 'false') &&
    (env.STRIPE_PAYMENTS_ENABLED === undefined || env.STRIPE_PAYMENTS_ENABLED === 'false') &&
    (env.SHOPIFY_CHECKOUT_ENABLED === undefined || env.SHOPIFY_CHECKOUT_ENABLED === 'false') &&
    (env.SHOPIFY_PRODUIT_PUBLIE === undefined || env.SHOPIFY_PRODUIT_PUBLIE === 'false') &&
    (env.SHOPIFY_PLAN_MENSUEL_VERIFIE === undefined || env.SHOPIFY_PLAN_MENSUEL_VERIFIE === 'false') &&
    (env.RUNAX_PREPRODUCTION === undefined || env.RUNAX_PREPRODUCTION === 'false')
  );
}

/** Appelé après l'identification serveur. Le domaine de test n'est jamais une preuve d'authentification. */
export function careerTrialAccount(env: Readonly<Record<string, string | undefined>>, email: string): boolean {
  return careerTrialEnvironment(env) && /^test-[a-z0-9-]+@example\.test(?![\s\S])/.test(email);
}
