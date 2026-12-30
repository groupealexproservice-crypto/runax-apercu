/** Adresse de présentation seulement. Ne change jamais la configuration d'identité ni la garde préproduction. */
export function adressePresentationRecette(site: string, env: NodeJS.ProcessEnv): string {
  const alias = env.RUNAX_RECETTE_ORIGINE_PRESENTATION;
  if (!alias) return site;
  if (
    alias !== 'https://runax.ca' ||
    !/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.up\.railway\.app$/.test(site) ||
    env.RUNAX_RECETTE_PORTAIL !== 'alias-authentifie-v1' ||
    env.RUNAX_ENVIRONNEMENT !== 'essai' ||
    env.RUNAX_PREPRODUCTION !== 'true' ||
    env.RUNAX_STOCKAGE !== 'postgres' ||
    env.RUNAX_COURRIEL_MODE !== 'console' ||
    env.RUNAX_TACHES_INTERVALLE_S !== '0' ||
    env.RUNAX_PWA_DESACTIVEE !== 'true' ||
    ![
      'NEXT_PUBLIC_INDEXABLE',
      'STRIPE_PAYMENTS_ENABLED',
      'SHOPIFY_CHECKOUT_ENABLED',
      'SHOPIFY_PRODUIT_PUBLIE',
      'SHOPIFY_PLAN_MENSUEL_VERIFIE',
      'RUNAX_ASSISTANT',
      'RUNAX_CONCOURS_REELS',
    ].every((nom) => env[nom] === 'false')
  )
    throw new Error('Adresse de présentation de recette refusée.');
  return alias;
}
