/**
 * Choix du stockage de l'instance (A2) : le fichier JSON par défaut, PostgreSQL sur demande explicite.
 *
 * - RUNAX_STOCKAGE : json (défaut si vide) ou postgres. Toute autre valeur empêche le serveur de démarrer.
 * - RUNAX_DATABASE_URL : chaîne de connexion PostgreSQL (postgres:// ou postgresql://), obligatoire avec postgres.
 *   Elle reste côté serveur et n'est jamais affichée, même dans un message d'erreur.
 * - Sur l'aperçu hébergé (CURSOR_APP_ID), si aucun stockage n'est choisi, DATABASE_URL sert de chaîne PostgreSQL.
 *   Sans cette chaîne, le serveur refuse de démarrer : le fichier JSON ne conserve pas les comptes après un redémarrage.
 *   Pendant la compilation, tant que la base n'est pas encore posée, le fichier JSON reste utilisé.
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

/** La compilation de l'hébergeur peut tourner avant que DATABASE_URL soit posée. */
function compilationEnCours(env: Env): boolean {
  return env.NEXT_PHASE === 'phase-production-build' || env.npm_lifecycle_event === 'build';
}

export function lireConfigurationStockage(env: Env = process.env): ConfigurationStockage {
  const type = env.RUNAX_STOCKAGE?.trim() || '';
  if (type === '' || type === 'json') {
    const urlHebergee = env.DATABASE_URL?.trim() ?? '';
    const heberge = (env.CURSOR_APP_ID?.trim() ?? '') !== '';
    if (type === '' && heberge) {
      if (urlHebergee === '') {
        if (compilationEnCours(env)) return { type: 'json' };
        throw new ErreurConfigurationStockage(
          'Sur l’aperçu hébergé, DATABASE_URL est obligatoire : le fichier JSON ne conserve pas les comptes.',
        );
      }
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
