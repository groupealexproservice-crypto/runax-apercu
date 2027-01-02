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
 * - le connecteur d'essai n'a pas sa place en production ni sur un site ouvert à l'indexation (lib/domain/connecteurs.ts) ;
 * - la clé du secret du second facteur (RUNAX_CLE_SECOND_FACTEUR) : mal formée, elle l'arrête partout ; absente, elle
 *   l'arrête en production, où le secret ne doit jamais être gardé tel quel dans la base ;
 * - en production, l'adresse de contact et la personne responsable de la vie privée doivent être connues : sans elles, des
 *   courriels et la politique de confidentialité ne donnent personne à joindre.
 *
 * Aucune variable ne permet de sauter ces contrôles. Next.js 16.5.1 n'appelle pas register() pendant `next build`
 * (vérifié le 12 décembre 2026) : la compilation n'est donc pas concernée.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { ErreurConfigurationAge, lireConfigurationAges } from '@/lib/domain/age';
import { courrielValide } from '@/lib/domain/comptes';
import { refusConnecteurEssai } from '@/lib/domain/connecteurs';
import { clesPaiementManquantes } from '@/lib/domain/paiement';
import { cleStripeLivePresente, paiementsStripeDemandes } from '@/lib/domain/cles-stripe';
import { refusPreproduction } from '@/lib/domain/preproduction';
import { reglagesCheckoutShopifyManquants } from '@/lib/domain/checkout-shopify';
import { ErreurConfigurationLangues, lireConfigurationLangues } from '@/lib/i18n/locales';
import { ErreurConfigurationPlateforme, lireIdentitePlateforme } from '@/lib/plateforme';
import { ErreurConfigurationCourriel, lireConfigurationCourriel, lireEnvironnement } from './courriel/configuration';
import { ErreurCleSecondFacteur, lireCleSecondFacteur } from './chiffrement-secret';
import { ErreurConfigurationStockage, lireConfigurationStockage } from './depots/configuration';
import { stockageDeInstance, type Stockage } from './depots';
import { VERSION_SCHEMA } from './depots/postgres';
import { ErreurConfigurationRevocations, lireConfigurationRevocations } from './revocations/configuration';
import { estJournalise } from './revocations/stockage';
import { ErreurBaseEnQuarantaine, etatReprisePostgres, exigerBaseOuverte } from './sauvegarde/quarantaine-postgres';
import { choixMigrationApercu } from '../../scripts/choix-base-apercu.mjs';
import { appliquerMigrations } from '../../scripts/moteur-migrations.mjs';

type Env = Record<string, string | undefined>;
type Journal = Pick<Console, 'error' | 'warn'>;

/** Variables de contact vides ou mal écrites. */
function contactsManquants(env: Env): string[] {
  const adresses = ['CONTACT_EMAIL', 'PRIVACY_OFFICER_EMAIL'].filter((nom) => !courrielValide(env[nom] ?? ''));
  return env.PRIVACY_OFFICER_NAME?.trim() ? adresses : [...adresses, 'PRIVACY_OFFICER_NAME'];
}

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
    const { type } = lireConfigurationStockage(env);
    // Un fichier local disparaît à la mise en ligne suivante, et les comptes avec lui, sans que /api/sante le dise.
    if (production && type !== 'postgres') {
      throw new ErreurConfigurationStockage('En production, RUNAX_STOCKAGE doit valoir postgres.');
    }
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
    lireConfigurationRevocations(env);
  } catch (erreur) {
    if (!(erreur instanceof ErreurConfigurationRevocations)) throw erreur;
    journal.error(`[démarrage] Journal des révocations refusé : ${erreur.message}`);
    refuse = true;
  }
  const contacts = production ? contactsManquants(env) : [];
  if (contacts.length > 0) {
    journal.error(`[démarrage] Contacts refusés : en production, ${contacts.join(', ')} à remplir ou à corriger.`);
    refuse = true;
  }
  const clesPaiement = clesPaiementManquantes(env);
  if (clesPaiement.length > 0) {
    journal.error(
      `[démarrage] Paiement refusé : ${clesPaiement.join(', ')} manquent alors que STRIPE_PAYMENTS_ENABLED=true.`,
    );
    refuse = true;
  }
  if (!paiementsStripeDemandes(env) && cleStripeLivePresente(env)) {
    journal.error(
      '[démarrage] Paiement refusé : une clé Stripe live est présente alors que STRIPE_PAYMENTS_ENABLED=false.',
    );
    refuse = true;
  }
  if (paiementsStripeDemandes(env) && cleStripeLivePresente(env)) {
    journal.error('[démarrage] Paiement refusé : cette livraison n’accepte que des clés Stripe de test.');
    refuse = true;
  }
  const checkoutShopify = reglagesCheckoutShopifyManquants(env);
  if (checkoutShopify.length > 0) {
    journal.error(
      `[démarrage] Checkout Shopify refusé : ${checkoutShopify.join(', ')} manquent alors que SHOPIFY_CHECKOUT_ENABLED=true.`,
    );
    refuse = true;
  }
  for (const raison of refusPreproduction(env)) {
    journal.error(`[démarrage] Préproduction refusée : ${raison}`);
    refuse = true;
  }
  const connecteur = refusConnecteurEssai(env);
  if (connecteur !== null) {
    journal.error(`[démarrage] Connecteur d’essai refusé : ${connecteur}`);
    refuse = true;
  }
  try {
    const cle = lireCleSecondFacteur(env);
    if (production && cle === null) {
      journal.error('[démarrage] Second facteur refusé : RUNAX_CLE_SECOND_FACTEUR manque en production.');
      refuse = true;
    }
  } catch (erreur) {
    if (!(erreur instanceof ErreurCleSecondFacteur)) throw erreur;
    journal.error(`[démarrage] Second facteur refusé : ${erreur.message}`);
    refuse = true;
  }
  if (refuse) arreter(1);
}

/** Raison pour laquelle la base ne peut pas servir, ou null si elle est prête. */
export async function etatBasePostgres(client: pg.ClientBase): Promise<string | null> {
  if ((await etatReprisePostgres(client)) !== null) return 'base restaurée en quarantaine : ouverture interdite.';
  return ecartSchemaPostgres(client);
}

/** Écart entre le schéma de la base et celui que le code attend, ou null. */
export async function ecartSchemaPostgres(client: pg.ClientBase): Promise<string | null> {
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
  let client: pg.Client | undefined;
  let phase = 'connexion';
  try {
    client = new pg.Client({
      connectionString: choix.url,
      application_name: 'runax-migrations',
      connectionTimeoutMillis: 10_000,
    });
    await client.connect();
    phase = 'contrôle de quarantaine';
    await exigerBaseOuverte(client);
    phase = 'migration';
    await appliquerMigrations(client, { dossier });
  } catch (erreur) {
    // Aucun message, nom, code ou détail libre du pilote/moteur ne doit parvenir au journal.
    const raison =
      erreur instanceof ErreurBaseEnQuarantaine
        ? 'base restaurée en quarantaine : réconciliation vérifiable requise.'
        : `échec de la phase « ${phase} ». Vérifier la configuration et le schéma.`;
    journal.error(`[démarrage] Migrations refusées sur l’aperçu hébergé : ${raison}`);
    arreter(1);
  } finally {
    await fermerClientDemarrage(client);
  }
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
  let client: pg.Client | undefined;
  let connexion = false;
  let raison: string | null = null;
  try {
    client = new pg.Client({
      connectionString: configuration.url,
      application_name: 'runax-demarrage',
      connectionTimeoutMillis: 5_000,
    });
    await client.connect();
    connexion = true;
    raison = await etatBasePostgres(client);
  } catch {
    // Un parseur, le pilote ou un stockage peuvent inclure une adresse ou un secret dans l'erreur brute.
    raison = connexion ? 'contrôle de la base impossible.' : 'connexion impossible.';
  } finally {
    await fermerClientDemarrage(client);
  }
  if (raison !== null) {
    journal.error(`[démarrage] Base PostgreSQL refusée : ${raison}`);
    arreter(1);
  }
}

/** Contrôles tentés : une autre instance en service peut être au milieu d'un retrait. */
const CONTROLES_REVOCATIONS = 3;

/**
 * Journal des révocations configuré : la base et son témoin disent la même chose. Un retrait interrompu est d'abord repris.
 * Une base plus ancienne que son témoin (restaurée, clonée ou ramenée en arrière, avec ou sans marque de quarantaine) ne
 * s'ouvre pas. Une base qui porte un journal ne s'ouvre pas non plus sans ses réglages : les retraits faits ensuite
 * n'auraient aucune preuve, et rien ne le dirait.
 */
export async function verifierRevocationsAuDemarrage(
  stockage: () => Stockage = stockageDeInstance,
  arreter: (code: number) => void = (code) => process.exit(code),
  journal: Journal = console,
): Promise<void> {
  let raison: string | null = null;
  try {
    const instance = stockage();
    if (!estJournalise(instance)) {
      if ((await instance.lire((d) => d.revocations.compter())) === 0) return;
      raison = 'cette base porte un journal, et ses réglages sont absents.';
    } else {
      for (let essai = 1; essai <= CONTROLES_REVOCATIONS; essai += 1) {
        await instance.resoudre();
        // Une autre instance peut écrire sans arrêt : au dernier essai, son retrait en cours n'est plus un désaccord.
        raison = await instance.controler({ enCoursAccepte: essai === CONTROLES_REVOCATIONS });
        if (raison === null) return;
      }
    }
  } catch {
    raison = 'contrôle impossible.';
  }
  journal.error(`[démarrage] Journal des révocations refusé : ${raison}`);
  arreter(1);
}

/** La fermeture secondaire ne masque pas le résultat principal et n'expose aucun message de pilote. */
async function fermerClientDemarrage(client: pg.Client | undefined): Promise<void> {
  try {
    await client?.end();
  } catch {
    // Comme auparavant, l'échec de fin de connexion ne doit pas propager l'erreur du pilote.
  }
}
