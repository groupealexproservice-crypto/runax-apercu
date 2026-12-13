/**
 * Contrôles exécutés une fois au démarrage du serveur (instrumentation.ts), avant la première requête :
 * - une configuration de courriel invalide arrête le serveur : mieux vaut ne pas démarrer que d'envoyer au mauvais
 *   endroit, ou de croire envoyer ;
 * - une configuration de stockage invalide l'arrête aussi ; avec PostgreSQL, la base doit répondre et son schéma doit
 *   être à la version attendue par le code (npm run db:migrer).
 *
 * Aucune variable ne permet de sauter ces contrôles. Next.js 16.5.1 n'appelle pas register() pendant `next build`
 * (vérifié le 12 décembre 2026) : la compilation n'est donc pas concernée.
 */
import pg from 'pg';
import { ErreurConfigurationCourriel, lireConfigurationCourriel } from './courriel/configuration';
import { ErreurConfigurationStockage, lireConfigurationStockage } from './depots/configuration';
import { VERSION_SCHEMA } from './depots/postgres';

type Env = Record<string, string | undefined>;
type Journal = Pick<Console, 'error' | 'warn'>;

export function verifierDemarrage(
  env: Env = process.env,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): void {
  try {
    const config = lireConfigurationCourriel(env);
    if (config.mode === 'console' && env.NODE_ENV === 'production') {
      journal.warn('[démarrage] Courriels en mode console : aucun message ne part (environnement hors production).');
    }
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationCourriel)) throw erreur;
    journal.error(`[démarrage] Configuration des courriels refusée : ${erreur.message}`);
    arreter(1);
  }
  try {
    lireConfigurationStockage(env);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationStockage)) throw erreur;
    journal.error(`[démarrage] Configuration du stockage refusée : ${erreur.message}`);
    arreter(1);
  }
}

/** Raison pour laquelle la base ne peut pas servir, ou null si elle est prête. */
export async function etatBasePostgres(client: pg.ClientBase): Promise<string | null> {
  const suivi = await client.query<{ existe: boolean }>(
    "SELECT to_regclass('schema_migrations') IS NOT NULL AS existe",
  );
  if (suivi.rows[0]?.existe !== true) return 'aucune migration appliquée (lancez npm run db:migrer).';
  const derniere = await client.query<{ version: string | null }>(
    'SELECT max(version) AS version FROM schema_migrations',
  );
  const version = derniere.rows[0]?.version ?? null;
  if (version === null || version < VERSION_SCHEMA) {
    return `schéma en version ${version ?? 'aucune'}, ${VERSION_SCHEMA} attendue (lancez npm run db:migrer).`;
  }
  if (version > VERSION_SCHEMA) {
    return `schéma en version ${version}, plus récent que ce code (${VERSION_SCHEMA}) : déployez la version correspondante.`;
  }
  return null;
}

/** Avec RUNAX_STOCKAGE=postgres : la base répond et son schéma est à jour. Sans effet avec le fichier JSON. */
export async function verifierBaseAuDemarrage(
  env: Env = process.env,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): Promise<void> {
  let configuration;
  try {
    configuration = lireConfigurationStockage(env);
  } catch {
    return; // déjà signalé par verifierDemarrage
  }
  if (configuration.type !== 'postgres') return;
  const client = new pg.Client({
    connectionString: configuration.url,
    application_name: 'runax-demarrage',
    connectionTimeoutMillis: 5_000,
  });
  let raison: string | null;
  try {
    await client.connect();
    raison = await etatBasePostgres(client);
  } catch (erreur) {
    // Les messages de pg ne contiennent pas la chaîne de connexion ; elle n'est jamais affichée.
    raison = `connexion impossible : ${erreur instanceof Error ? erreur.message : String(erreur)}`;
  } finally {
    await client.end().catch(() => {});
  }
  if (raison !== null) {
    journal.error(`[démarrage] Base PostgreSQL refusée : ${raison}`);
    arreter(1);
  }
}
