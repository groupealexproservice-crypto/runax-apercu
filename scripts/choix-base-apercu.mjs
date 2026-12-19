/**
 * Décide si l'aperçu hébergé doit migrer, et vers quelle base.
 * La chaîne n'est jamais écrite dans le message : seul l'appelant la reçoit, pour s'y connecter.
 *
 * - Hors hébergement, ou si RUNAX_STOCKAGE=json : rien.
 * - RUNAX_STOCKAGE=postgres : seulement RUNAX_DATABASE_URL. DATABASE_URL_UNPOOLED ne remplace pas ce choix.
 * - Stockage non choisi : DATABASE_URL_UNPOOLED s'il est posé (connexion directe), sinon DATABASE_URL.
 *   Tant que ni l'une ni l'autre n'est posée, rien : la compilation peut précéder la base.
 */
const URL_POSTGRES = /^postgres(ql)?:\/\//;

export function choixMigrationApercu(env) {
  const heberge = (env.CURSOR_APP_ID?.trim() ?? '') !== '';
  const stockage = (env.RUNAX_STOCKAGE?.trim() ?? '').toLowerCase();
  if (!heberge || stockage === 'json') {
    return {
      action: 'rien',
      message: 'Migrations de l’aperçu : rien à faire hors hébergement, ou stockage JSON choisi.',
    };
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
