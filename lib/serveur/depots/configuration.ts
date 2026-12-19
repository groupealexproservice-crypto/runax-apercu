/**
 * Choix du stockage de l'instance (A2) : le fichier JSON par défaut, PostgreSQL sur demande explicite.
 *
 * - RUNAX_STOCKAGE : json (défaut si vide) ou postgres. Toute autre valeur empêche le serveur de démarrer.
 * - RUNAX_DATABASE_URL : chaîne de connexion PostgreSQL (postgres:// ou postgresql://), obligatoire avec postgres.
 *   Elle reste côté serveur et n'est jamais affichée, même dans un message d'erreur.
 * - Sur l'aperçu hébergé (CURSOR_APP_ID), si aucun stockage n'est choisi, DATABASE_URL sert de chaîne PostgreSQL.
 *   Ailleurs, DATABASE_URL seule ne change rien : le fichier JSON reste le défaut.
 */

type Env = Record<string, string | undefined>;

export class ErreurConfigurationStockage extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurConfigurationStockage';
  }
}

export type ConfigurationStockage = { type: 'json' } | { type: 'postgres'; url: string };

const URL_POSTGRES = /^postgres(ql)?:\/\//;

export function lireConfigurationStockage(env: Env = process.env): ConfigurationStockage {
  const type = env.RUNAX_STOCKAGE?.trim() || '';
  if (type === '' || type === 'json') {
    const urlHebergee = env.DATABASE_URL?.trim() ?? '';
    const heberge = (env.CURSOR_APP_ID?.trim() ?? '') !== '';
    if (type === '' && heberge && urlHebergee !== '') {
      if (!URL_POSTGRES.test(urlHebergee)) {
        throw new ErreurConfigurationStockage('DATABASE_URL doit commencer par postgres:// ou postgresql://.');
      }
      return { type: 'postgres', url: urlHebergee };
    }
    return { type: 'json' };
  }
  if (type !== 'postgres') {
    throw new ErreurConfigurationStockage(`RUNAX_STOCKAGE doit valoir json ou postgres (valeur reçue : « ${type} »).`);
  }
  const url = env.RUNAX_DATABASE_URL?.trim() ?? '';
  if (url === '') throw new ErreurConfigurationStockage('RUNAX_STOCKAGE=postgres exige RUNAX_DATABASE_URL.');
  if (!URL_POSTGRES.test(url)) {
    throw new ErreurConfigurationStockage('RUNAX_DATABASE_URL doit commencer par postgres:// ou postgresql://.');
  }
  return { type: 'postgres', url };
}
