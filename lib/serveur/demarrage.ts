/**
 * Contrôles exécutés une fois au démarrage du serveur (instrumentation.ts), avant la première requête :
 * - l'adresse publique de la plateforme (lib/plateforme.ts) : en production, obligatoire, en https, sur un nom de
 *   domaine ;
 * - une configuration de courriel invalide arrête le serveur : mieux vaut ne pas démarrer que d'envoyer au mauvais
 *   endroit, ou de croire envoyer ;
 * - une configuration de stockage invalide l'arrête aussi ; avec PostgreSQL, la base doit répondre et son schéma doit
 *   être à la version attendue par le code (npm run db:migrer) ;
 * - des âges minimaux invalides (hors de 13 à 16 ans, pays inconnu) l'arrêtent aussi : l'inscription ne doit jamais
 *   appliquer un âge non permis (lib/domain/age.ts) ;
 * - une langue inconnue dans RUNAX_LANGUES l'arrête aussi (lib/i18n/locales.ts) : une faute de frappe ne doit pas
 *   laisser croire qu'une langue est publiée ;
 * - la clé des données de santé (coffre.ts) : obligatoire en production, et une base qui garde des valeurs écrites avec une
 *   clé absente l'arrête aussi, plutôt que d'échouer page par page ;
 * - le connecteur d'essai n'a pas sa place en production ni sur un site ouvert à l'indexation (lib/domain/connecteurs.ts).
 *
 * Aucune variable ne permet de sauter ces contrôles. Next.js 16.5.1 n'appelle pas register() pendant `next build`
 * (vérifié le 12 décembre 2026) : la compilation n'est donc pas concernée.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { ErreurConfigurationAge, lireConfigurationAges } from '@/lib/domain/age';
import { refusConnecteurEssai } from '@/lib/domain/connecteurs';
import { clesPaiementManquantes } from '@/lib/domain/paiement';
import { ErreurConfigurationLangues, lireConfigurationLangues } from '@/lib/i18n/locales';
import { ErreurConfigurationPlateforme, lireIdentitePlateforme } from '@/lib/plateforme';
import { clesInconnues, ErreurCoffre, lireClesDonnees, type ClesDonnees } from './coffre';
import { ErreurConfigurationCourriel, lireConfigurationCourriel, lireEnvironnement } from './courriel/configuration';
import { ErreurConfigurationStockage, lireConfigurationStockage } from './depots/configuration';
import { VERSION_SCHEMA } from './depots/postgres';
import { REQUETE_CLES_ECRITES } from './rechiffrement';
import { choixMigrationApercu } from '../../scripts/choix-base-apercu.mjs';
import { appliquerMigrations } from '../../scripts/moteur-migrations.mjs';

type Env = Record<string, string | undefined>;
type Journal = Pick<Console, 'error' | 'warn'>;

export function verifierDemarrage(
  env: Env = process.env,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): void {
  // Tous les refus sont signalés avant l'arrêt : une seule relance suffit pour tout corriger.
  let refuse = false;
  let production = false;
  try {
    production = lireEnvironnement(env) === 'production';
  } catch {
    // Valeur invalide : signalée ci-dessous avec la configuration des courriels.
  }
  try {
    lireIdentitePlateforme(env, production);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationPlateforme)) throw erreur;
    journal.error(`[démarrage] Identité de la plateforme refusée : ${erreur.message}`);
    refuse = true;
  }
  try {
    const config = lireConfigurationCourriel(env);
    if (config.mode === 'console' && env.NODE_ENV === 'production') {
      journal.warn('[démarrage] Courriels en mode console : aucun message ne part (environnement hors production).');
    }
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationCourriel)) throw erreur;
    journal.error(`[démarrage] Configuration des courriels refusée : ${erreur.message}`);
    refuse = true;
  }
  try {
    lireConfigurationStockage(env);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationStockage)) throw erreur;
    journal.error(`[démarrage] Configuration du stockage refusée : ${erreur.message}`);
    refuse = true;
  }
  try {
    lireConfigurationAges(env);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationAge)) throw erreur;
    journal.error(`[démarrage] Âges minimaux refusés : ${erreur.message}`);
    refuse = true;
  }
  try {
    lireConfigurationLangues(env);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationLangues)) throw erreur;
    journal.error(`[démarrage] Langues refusées : ${erreur.message}`);
    refuse = true;
  }
  try {
    if (lireClesDonnees(env).developpement && env.NODE_ENV === 'production') {
      journal.warn(
        '[démarrage] Données de santé chiffrées avec la clé publique du développement : aucune protection (environnement hors production).',
      );
    }
  } catch (erreur) {
    if (!(erreur instanceof ErreurCoffre)) throw erreur;
    journal.error(`[démarrage] Clé des données refusée : ${erreur.message}`);
    refuse = true;
  }
  const clesPaiement = clesPaiementManquantes(env);
  if (clesPaiement.length > 0) {
    journal.error(
      `[démarrage] Paiement refusé : ${clesPaiement.join(', ')} manquent alors que STRIPE_PAYMENTS_ENABLED=true.`,
    );
    refuse = true;
  }
  const connecteur = refusConnecteurEssai(env);
  if (connecteur !== null) {
    journal.error(`[démarrage] Connecteur d’essai refusé : ${connecteur}`);
    refuse = true;
  }
  if (refuse) arreter(1);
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

/** Raison pour laquelle des valeurs chiffrées ne se liraient pas avec les clés de cet environnement, ou null. */
export async function etatCoffrePostgres(client: pg.ClientBase, cles: ClesDonnees): Promise<string | null> {
  const { rows } = await client.query<{ cle: string }>(REQUETE_CLES_ECRITES);
  const manquantes = clesInconnues(
    rows.map(({ cle }) => cle),
    cles,
  );
  if (manquantes.length === 0) return null;
  return (
    `des données sont chiffrées avec une clé absente de cet environnement (${manquantes.join(', ')}) : ` +
    'remettez-la dans RUNAX_CLE_DONNEES_ANCIENNES (docs/sauvegardes.md).'
  );
}

/**
 * Sur l'aperçu hébergé seulement : applique les migrations avant le contrôle de schéma.
 * Hors de cet hébergement, rien n'est fait. Ce n'est pas la production : la sauvegarde obligatoire
 * reste celle de `npm run db:migrer` quand RUNAX_ENVIRONNEMENT=production.
 */
function dossierMigrations(): string | null {
  const dossier = join(process.cwd(), 'db', 'migrations');
  return existsSync(join(dossier, '0001_schema_initial.sql')) ? dossier : null;
}

export async function migrerBaseHebergee(
  env: Env = process.env,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): Promise<void> {
  if ((env.CURSOR_APP_ID?.trim() ?? '') === '') return;
  const configuration = lireConfigurationStockage(env);
  if (configuration.type !== 'postgres') return;
  const choix = choixMigrationApercu(env);
  if (choix.action !== 'migrer') {
    journal.error(`[démarrage] Migrations refusées sur l’aperçu hébergé : ${choix.message}`);
    arreter(1);
    return;
  }
  const dossier = dossierMigrations();
  if (dossier === null) {
    journal.error('[démarrage] Migrations introuvables sur l’aperçu hébergé.');
    arreter(1);
    return;
  }
  const client = new pg.Client({
    connectionString: choix.url,
    application_name: 'runax-migrations',
    connectionTimeoutMillis: 10_000,
  });
  try {
    await client.connect();
    await appliquerMigrations(client, { dossier });
  } catch (erreur) {
    journal.error(
      `[démarrage] Migrations refusées sur l’aperçu hébergé : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
    );
    arreter(1);
  } finally {
    await client.end().catch(() => {});
  }
}

/** Avec RUNAX_STOCKAGE=postgres : la base répond, son schéma est à jour, ses valeurs chiffrées se lisent. Sans effet en JSON. */
export async function verifierBaseAuDemarrage(
  env: Env = process.env,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): Promise<void> {
  let configuration;
  let cles: ClesDonnees;
  try {
    configuration = lireConfigurationStockage(env);
    cles = lireClesDonnees(env);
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
    raison = (await etatBasePostgres(client)) ?? (await etatCoffrePostgres(client, cles));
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
