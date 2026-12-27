/**
 * Décide si l'aperçu hébergé doit migrer, et vers quelle base.
 * La chaîne n'est jamais écrite dans le message : seul l'appelant la reçoit, pour s'y connecter.
 *
 * - Hors hébergement, ou si RUNAX_STOCKAGE=json : rien.
 * - Un aperçu qui migre doit déclarer explicitement RUNAX_ENVIRONNEMENT=essai ou developpement,
 *   sans signal de diffusion publique ou de paiement. NODE_ENV=production décrit aussi le build d’un aperçu.
 * - RUNAX_STOCKAGE=postgres : seulement RUNAX_DATABASE_URL. DATABASE_URL_UNPOOLED ne remplace pas ce choix.
 * - Stockage non choisi : DATABASE_URL_UNPOOLED s'il est posé (connexion directe), sinon DATABASE_URL.
 *   Tant que ni l'une ni l'autre n'est posée, rien : la compilation peut précéder la base.
 */
const URL_POSTGRES = /^postgres(ql)?:\/\//;
const DRAPEAUX_INCOMPATIBLES = [
  'NEXT_PUBLIC_INDEXABLE',
  'STRIPE_PAYMENTS_ENABLED',
  'SHOPIFY_CHECKOUT_ENABLED',
  'SHOPIFY_PRODUIT_PUBLIE',
  'SHOPIFY_PLAN_MENSUEL_VERIFIE',
];

export function choixMigrationApercu(env) {
  const heberge = (env.CURSOR_APP_ID?.trim() ?? '') !== '';
  const stockage = (env.RUNAX_STOCKAGE?.trim() ?? '').toLowerCase();
  if (!heberge || stockage === 'json') {
    return {
      action: 'rien',
      message: 'Migrations de l’aperçu : rien à faire hors hébergement, ou stockage JSON choisi.',
    };
  }
  // Ne jamais déduire l'autorisation de migrer du marqueur d'hébergement ou de NODE_ENV.
  const environnement = (env.RUNAX_ENVIRONNEMENT?.trim() ?? '').toLowerCase();
  if (environnement !== 'essai' && environnement !== 'developpement') {
    return {
      action: 'refus',
      message:
        'Les migrations automatiques sont réservées à RUNAX_ENVIRONNEMENT=essai ou developpement explicite. En production, utiliser la migration dédiée avec sauvegarde.',
    };
  }
  for (const nom of DRAPEAUX_INCOMPATIBLES) {
    if ((env[nom]?.trim() ?? '').toLowerCase() === 'true') {
      return { action: 'refus', message: `${nom} doit rester faux pour les migrations automatiques de l’aperçu.` };
    }
  }
  const adresse = env.NEXT_PUBLIC_SITE_URL?.trim() ?? '';
  if (adresse !== '') {
    try {
      const urlPublique = new URL(adresse);
      if (!['http:', 'https:'].includes(urlPublique.protocol) || !urlPublique.hostname) {
        return { action: 'refus', message: 'NEXT_PUBLIC_SITE_URL est invalide pour les migrations automatiques.' };
      }
      const hote = urlPublique.hostname.toLowerCase().replace(/\.$/, '');
      if (hote === 'runax.ca' || hote === 'www.runax.ca') {
        return { action: 'refus', message: 'NEXT_PUBLIC_SITE_URL ne doit pas viser le domaine public de production.' };
      }
    } catch {
      return { action: 'refus', message: 'NEXT_PUBLIC_SITE_URL est invalide pour les migrations automatiques.' };
    }
  }
  if (stockage === 'postgres') {
    const url = env.RUNAX_DATABASE_URL?.trim() ?? '';
    if (url === '') return { action: 'refus', message: 'RUNAX_STOCKAGE=postgres exige RUNAX_DATABASE_URL.' };
    if (!URL_POSTGRES.test(url)) {
      return { action: 'refus', message: 'RUNAX_DATABASE_URL doit commencer par postgres:// ou postgresql://.' };
    }
    return { action: 'migrer', url };
  }
  if (stockage !== '') {
    return { action: 'refus', message: 'RUNAX_STOCKAGE doit valoir json ou postgres.' };
  }
  const directe = env.DATABASE_URL_UNPOOLED?.trim() ?? '';
  if (directe !== '' && !URL_POSTGRES.test(directe)) {
    return { action: 'refus', message: 'DATABASE_URL_UNPOOLED doit commencer par postgres:// ou postgresql://.' };
  }
  const url = directe || (env.DATABASE_URL?.trim() ?? '');
  if (url === '') {
    return {
      action: 'rien',
      message: 'Migrations de l’aperçu : rien à faire hors hébergement, ou base pas encore posée.',
    };
  }
  if (!URL_POSTGRES.test(url)) {
    return { action: 'refus', message: 'DATABASE_URL doit commencer par postgres:// ou postgresql://.' };
  }
  return { action: 'migrer', url };
}
