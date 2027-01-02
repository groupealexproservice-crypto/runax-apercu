/**
 * Transfert des données entre le fichier JSON et PostgreSQL (A2.5).
 *
 * - Import : analyse sans problème, connexion à la base nommée par la personne qui migre, schéma à jour, base vide ;
 *   puis, dans une seule transaction, écriture par les dépôts (les mêmes règles que l'application), relecture complète
 *   et comparaison des empreintes de chaque collection. La moindre différence annule tout : rien n'est écrit.
 * - Retour au fichier : lecture cohérente de PostgreSQL, écriture dans un dossier sans fichier de données (aucun
 *   écrasement), par l'adaptateur JSON, puis relecture et comparaison des empreintes.
 *
 * Données réelles : refusées tant que la porte G5 du lot A n'est pas franchie. Seules passent les données dont tous les
 * comptes sont marqués comme fictifs (courriel en @example.test et pseudo en « test- »), comme celles de
 * scripts/donnees-fictives.ts. Lever cette garde demande une modification du code, après autorisation écrite.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { AGE_COMPTES_ANTERIEURS } from '@/lib/domain/age';
import { etatBasePostgres } from '../demarrage';
import { descriptionDe, NOMS_DECRITS, type DepotTable } from '../depots/decrites';
import { depotsSurDonnees } from '../depots/json';
import { depotsSurClient, lireToutesLesDonnees } from '../depots/postgres';
import type { Depots } from '../depots/types';
import { reprendreAncienFichier, type Donnees, type UsagerStocke } from '../modele';
import { rattacherAuxSuivis } from '../rattachement';
import { creerMagasin, NOM_FICHIER } from '../stockage';
import { analyserDonnees, type RapportAnalyse } from './analyse';
import { calculerEmpreintes, collectionsDifferentes, type Empreintes } from './empreinte';

export class ErreurMigration extends Error {
  /** Rapport d'analyse, quand c'est lui qui a bloqué. */
  readonly rapport: RapportAnalyse | null;

  constructor(message: string, rapport: RapportAnalyse | null = null) {
    super(message);
    this.name = 'ErreurMigration';
    this.rapport = rapport;
  }
}

/** Tables de l'application : toutes doivent être vides avant un import. */
export const TABLES: readonly string[] = [
  'usagers',
  'sessions',
  'sorties',
  'commentaires',
  'bravos',
  'blocages',
  'signalements',
  'evenements_audit',
  'plans_enregistres',
  'coachs',
  'affectations',
  'programmes',
  'jetons',
  'avis_incidents',
  'courriels',
  'consentements',
  'decisions_moderation',
  'profils_coureur',
  'abonnements',
  'evenements_paiement',
  'messages_coach',
  'syntheses_hebdo',
  'alertes_suivi',
  'preferences_rappels',
  'rappels_envoyes',
  'bilans_recuperation',
  'clubs',
  'club_membres',
  'challenges',
  'challenge_participants',
  'evenements_sportifs',
  'evenement_participants',
  ...NOMS_DECRITS.map((nom) => descriptionDe(nom).table),
];

export type Table = string;

/** Clé du verrou consultatif : deux migrations lancées en même temps passent l'une après l'autre. */
const VERROU_MIGRATION = 2_026_121_305;

export const DOMAINE_FICTIF = '@example.test';
export const PREFIXE_FICTIF = 'test-';

export const MESSAGE_DONNEES_REELLES =
  "Ces données contiennent des comptes qui ne sont pas marqués comme fictifs (courriel en @example.test et pseudo en « test- »). La migration de données réelles n'est pas autorisée à ce stade (porte G5 du lot A) : rien n'a été écrit.";

/** Vrai si chaque compte porte les deux marques des comptes de test. */
export function comptesTousFictifs(donnees: {
  usagers: readonly Pick<UsagerStocke, 'courriel' | 'pseudo'>[];
}): boolean {
  return donnees.usagers.every((u) => u.courriel.endsWith(DOMAINE_FICTIF) && u.pseudo.startsWith(PREFIXE_FICTIF));
}

/**
 * Écrit toutes les données par les dépôts, dans l'ordre d'import (chaque collection ne désigne que des comptes déjà
 * écrits). Les deux adaptateurs appliquent leurs refus d'unicité ; un refus silencieux devient une erreur.
 */
export async function importerDonnees(d: Depots, donnees: Donnees): Promise<void> {
  for (const usager of donnees.usagers) await d.usagers.inserer(usager);
  for (const session of donnees.sessions) await d.sessions.inserer(session);
  for (const sortie of donnees.sorties) await d.sorties.inserer(sortie);
  for (const blocage of donnees.blocages) await d.blocages.inserer(blocage);
  for (const [position, signalement] of donnees.signalements.entries()) {
    if (!(await d.signalements.insererSiNouveau(signalement))) {
      throw new ErreurMigration(`Signalement en position ${position} écarté comme doublon : import interrompu.`);
    }
  }
  for (const evenement of donnees.audit ?? []) await d.audit.inserer(evenement);
  for (const plan of donnees.plans ?? []) await d.plans.inserer(plan);
  for (const [position, coach] of (donnees.coachs ?? []).entries()) {
    if (!(await d.coachs.inserer(coach))) {
      throw new ErreurMigration(`Rôle coach en position ${position} écarté comme doublon : import interrompu.`);
    }
  }
  for (const affectation of donnees.affectations ?? []) await d.affectations.inserer(affectation);
  for (const programme of donnees.programmes ?? []) await d.programmes.inserer(programme);
  for (const jeton of donnees.jetons ?? []) await d.jetons.inserer(jeton);
  // Les avis d'incident avant la file : chaque message « avis-incident » désigne son avis.
  for (const avis of donnees.avisIncidents ?? []) await d.avisIncidents.inserer(avis);
  for (const courriel of donnees.courriels ?? []) await d.courriels.inserer(courriel);
  for (const consentement of donnees.consentements ?? []) await d.consentements.inserer(consentement);
  for (const decision of donnees.decisions ?? []) await d.decisions.inserer(decision);
  for (const profil of donnees.profils ?? []) await d.profils.enregistrer(profil);
  for (const abonnement of donnees.abonnements ?? []) await d.abonnements.enregistrer(abonnement);
  for (const evenement of donnees.evenementsPaiement ?? []) {
    if (!(await d.evenementsPaiement.noter(evenement))) {
      throw new ErreurMigration(`Événement de paiement ${evenement.id} écarté comme doublon : import interrompu.`);
    }
  }
  for (const message of donnees.messagesCoach ?? []) await d.messagesCoach.inserer(message);
  for (const synthese of donnees.synthesesHebdo ?? []) await d.synthesesHebdo.enregistrer(synthese);
  for (const alerte of donnees.alertesSuivi ?? []) await d.alertesSuivi.inserer(alerte);
  for (const preference of donnees.preferencesRappels ?? []) await d.preferencesRappels.enregistrer(preference);
  for (const rappel of donnees.rappelsEnvoyes ?? []) await d.rappelsEnvoyes.inserer(rappel);
  for (const bilan of donnees.bilansRecuperation ?? []) await d.bilansRecuperation.enregistrer(bilan);
  for (const club of donnees.clubs ?? []) await d.social.insererClub(club);
  for (const membre of donnees.clubMembres ?? []) await d.social.ajouterMembre(membre);
  for (const challenge of donnees.challenges ?? []) await d.social.insererChallenge(challenge);
  for (const participant of donnees.challengeParticipants ?? [])
    await d.social.ajouterParticipantChallenge(participant);
  for (const evenement of donnees.evenementsSportifs ?? []) await d.social.insererEvenement(evenement);
  for (const participant of donnees.evenementParticipants ?? [])
    await d.social.ajouterParticipantEvenement(participant);
  for (const nom of NOMS_DECRITS) {
    const depot = d[nom] as unknown as DepotTable<object>;
    for (const ligne of donnees[nom] ?? []) await depot.inserer(ligne);
  }
}

function exigerAnalysePropre(donnees: unknown): { analyse: RapportAnalyse; source: Donnees } {
  const analyse = analyserDonnees(donnees);
  if (analyse.problemes.length > 0) {
    throw new ErreurMigration(
      `${analyse.problemes.length} problème(s) relevé(s) par l'analyse : rien n'a été écrit.`,
      analyse,
    );
  }
  const source = donnees as Donnees;
  if (!comptesTousFictifs(source)) throw new ErreurMigration(MESSAGE_DONNEES_REELLES);
  return { analyse, source };
}

async function annuler(client: pg.PoolClient): Promise<boolean> {
  try {
    await client.query('ROLLBACK');
    return true;
  } catch {
    return false;
  }
}

/**
 * La connexion désigne bien la base confirmée, en UTF-8, avec des dates au format ISO (les adaptateurs relisent les
 * dates et les horodatages dans ce format), et son schéma est à la version du code.
 */
async function controlerConnexion(client: pg.ClientBase, baseConfirmee: string): Promise<void> {
  const { rows } = await client.query<{ base: string; encodage: string; style: string }>(
    "SELECT current_database() AS base, current_setting('server_encoding') AS encodage, current_setting('DateStyle') AS style",
  );
  const reglages = rows[0];
  if (!reglages || reglages.base !== baseConfirmee) {
    throw new ErreurMigration(
      `La connexion désigne la base « ${reglages?.base ?? '?'} », pas « ${baseConfirmee} » : rien n'a été fait.`,
    );
  }
  if (reglages.encodage !== 'UTF8') {
    throw new ErreurMigration(`La base est encodée en ${reglages.encodage}, pas en UTF8 : rien n'a été fait.`);
  }
  if (!reglages.style.startsWith('ISO')) {
    throw new ErreurMigration(`Le réglage DateStyle vaut « ${reglages.style} » ; ISO est requis : rien n'a été fait.`);
  }
  const etat = await etatBasePostgres(client);
  if (etat !== null) throw new ErreurMigration(`Schéma non prêt : ${etat} Rien n'a été fait.`);
}

/** Nombre de lignes de chaque table de l'application. */
export async function compterLignes(client: pg.ClientBase): Promise<Record<Table, number>> {
  const { rows } = await client.query<Record<Table, string>>(
    `SELECT ${TABLES.map((table) => `(SELECT count(*) FROM ${table}) AS ${table}`).join(', ')}`,
  );
  const ligne = rows[0];
  return Object.fromEntries(TABLES.map((table) => [table, Number(ligne?.[table] ?? 0)])) as Record<Table, number>;
}

export interface OptionsMigration {
  /** Nom de la base visée, confirmé par la personne qui migre : ce doit être celui de la connexion. */
  baseConfirmee: string;
  /** Réservé aux tests : appelé après l'écriture et avant la relecture, dans la même transaction. */
  avantVerification?: (client: pg.ClientBase) => Promise<void>;
}

export interface ResultatTransfert {
  analyse: RapportAnalyse;
  /** Empreintes des données relues après l'écriture : égales à celles de la source. */
  empreintes: Empreintes;
}

/** Importe des données du fichier JSON dans une base PostgreSQL vide. Tout ou rien. */
export async function migrerVersPostgres(
  donnees: unknown,
  pool: pg.Pool,
  options: OptionsMigration,
): Promise<ResultatTransfert> {
  const { analyse, source } = exigerAnalysePropre(donnees);
  const attendues = calculerEmpreintes(source);
  const client = await pool.connect();
  let saine = true;
  try {
    await controlerConnexion(client, options.baseConfirmee);
    await client.query('BEGIN');
    try {
      // Un import complet dépasse les délais pensés pour une requête de l'application.
      await client.query("SET LOCAL statement_timeout = '10min'");
      await client.query("SET LOCAL idle_in_transaction_session_timeout = '10min'");
      await client.query('SELECT pg_advisory_xact_lock($1)', [VERROU_MIGRATION]);
      const occupees = Object.entries(await compterLignes(client)).filter(([, nombre]) => nombre > 0);
      if (occupees.length > 0) {
        throw new ErreurMigration(
          `La base contient déjà des données (${occupees.map(([table, nombre]) => `${table} : ${nombre}`).join(', ')}) : la migration ne s'applique qu'à une base vide. Rien n'a été écrit.`,
        );
      }
      await importerDonnees(depotsSurClient(client), source);
      await options.avantVerification?.(client);
      const relues = calculerEmpreintes(await lireToutesLesDonnees(client));
      const differences = collectionsDifferentes(attendues, relues);
      if (differences.length > 0) {
        throw new ErreurMigration(
          `La relecture diffère de la source pour : ${differences.join(', ')}. Tout est annulé : rien n'a été écrit.`,
        );
      }
      await client.query('COMMIT');
      return { analyse, empreintes: relues };
    } catch (erreur) {
      saine = await annuler(client);
      throw erreur;
    }
  } finally {
    client.release(!saine);
  }
}

/** Lit toutes les données d'une base PostgreSQL, dans une lecture cohérente. */
export async function exporterDepuisPostgres(pool: pg.Pool, baseConfirmee: string): Promise<Donnees> {
  const client = await pool.connect();
  let saine = true;
  try {
    await controlerConnexion(client, baseConfirmee);
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    try {
      await client.query("SET LOCAL statement_timeout = '10min'");
      const donnees = await lireToutesLesDonnees(client);
      await client.query('COMMIT');
      return donnees;
    } catch (erreur) {
      saine = await annuler(client);
      throw erreur;
    }
  } finally {
    client.release(!saine);
  }
}

async function existe(chemin: string): Promise<boolean> {
  try {
    await fs.access(chemin);
    return true;
  } catch {
    return false;
  }
}

/** Contenu brut de donnees.json, sans contrôle de forme : l'analyse s'en charge. */
export async function lireFichierDonnees(dossier: string): Promise<unknown> {
  const chemin = path.join(dossier, NOM_FICHIER);
  let texte: string;
  try {
    texte = await fs.readFile(chemin, 'utf8');
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new ErreurMigration(`Aucun fichier ${NOM_FICHIER} dans ce dossier.`);
    }
    throw erreur;
  }
  let brut: unknown;
  try {
    brut = JSON.parse(texte) as unknown;
  } catch {
    throw new ErreurMigration(`Le fichier ${NOM_FICHIER} n'est pas un JSON lisible.`);
  }
  if (typeof brut === 'object' && brut !== null && 'reprise' in brut) {
    throw new ErreurMigration(
      `Le fichier ${NOM_FICHIER} vient d'une restauration, en quarantaine : il ne se transfère pas.`,
    );
  }
  // Fichier antérieur à l'A1 (2e partie), à la conformité (C1), à la modération (C2), au changement d'adresse, aux avis
  // d'incident, aux mesures sur un profil, à la langue des accords ou à la version réunie (second facteur, prénom,
  // effort ressenti, tours, tracé, motif d'une alerte) ou au socle des sorties (heure de départ, activité, terrain,
  // connecteur) : mêmes valeurs que l'application (completerDonnees) : adresse non
  // vérifiée, courriels en français, pays inconnu, âge minimal de 14 ans, aucun changement d'adresse en cours, aucune
  // fréquence cardiaque, signalement fermé à sa date de création, aucun message lié à un avis, décision sans mesure sur
  // un profil, accord donné sur le texte français, second facteur inactif, aucun prénom, effort, tracé ni motif. Une
  // entrée qui n'est pas un objet reste telle quelle : l'analyse la signalera. Des tests vérifient que la liste suit
  // celle de l'application (tests/unit/migration.test.ts).
  const objets = (
    cle:
      | 'usagers'
      | 'sorties'
      | 'signalements'
      | 'courriels'
      | 'jetons'
      | 'decisions'
      | 'consentements'
      | 'alertesSuivi'
      | 'abonnements'
      | 'profils',
  ): Record<string, unknown>[] => {
    const liste = (brut as Record<string, unknown> | null)?.[cle];
    return Array.isArray(liste)
      ? liste.filter((e): e is Record<string, unknown> => e !== null && typeof e === 'object' && !Array.isArray(e))
      : [];
  };
  // Fichier d'avant les migrations 0019, 0020 et 0023 : ce qu'elles font à la base, comme l'application le fait au fichier.
  if (brut !== null && typeof brut === 'object' && !Array.isArray(brut)) {
    reprendreAncienFichier(brut as Record<string, unknown>);
    rattacherAuxSuivis(brut);
  }
  for (const champs of objets('usagers')) {
    if (!('courrielVerifieLe' in champs)) champs.courrielVerifieLe = null;
    if (!('langue' in champs)) champs.langue = 'fr';
    if (!('pays' in champs)) champs.pays = null;
    if (!('ageMinimum' in champs)) champs.ageMinimum = AGE_COMPTES_ANTERIEURS;
    if (!('courrielEnAttente' in champs)) champs.courrielEnAttente = null;
    if (!('courrielEnAttenteLe' in champs)) champs.courrielEnAttenteLe = null;
    if (!('secondFacteurSecret' in champs)) champs.secondFacteurSecret = null;
    if (!('secondFacteurCodes' in champs)) champs.secondFacteurCodes = null;
    if (!('secondFacteurActiveLe' in champs)) champs.secondFacteurActiveLe = null;
    if (!('secondFacteurDernierPas' in champs)) champs.secondFacteurDernierPas = null;
    if (!('prenom' in champs)) champs.prenom = '';
  }
  for (const champs of objets('courriels')) {
    if (!('destinataire' in champs)) champs.destinataire = null;
    if (!('avisId' in champs)) champs.avisId = null;
  }
  for (const champs of objets('jetons')) {
    if (!('courrielARetablir' in champs)) champs.courrielARetablir = null;
  }
  for (const champs of objets('signalements')) {
    // La date de fermeture n'était pas gardée : la date du signalement la remplace, comme dans la migration 0004.
    if (!('fermeLe' in champs)) champs.fermeLe = champs.statut === 'ouvert' ? null : champs.creeLe;
  }
  for (const champs of objets('consentements')) {
    if (!('langue' in champs)) champs.langue = 'fr';
    if (!('causeFin' in champs)) champs.causeFin = null;
  }
  for (const champs of objets('alertesSuivi')) {
    if (!('motifDecision' in champs)) champs.motifDecision = null;
  }
  for (const champs of objets('decisions')) {
    if (!('pseudoRemplace' in champs)) champs.pseudoRemplace = false;
    if (!('ancienPseudo' in champs)) champs.ancienPseudo = '';
    if (!('pseudoAttribue' in champs)) champs.pseudoAttribue = '';
    if (!('presentationRetiree' in champs)) champs.presentationRetiree = false;
    if (!('anciennePresentation' in champs)) champs.anciennePresentation = '';
  }
  for (const champs of objets('sorties')) {
    if (!('fcMoyenne' in champs)) champs.fcMoyenne = null;
    if (!('fcMax' in champs)) champs.fcMax = null;
    if (!('ressenti' in champs)) champs.ressenti = '';
    if (!('rpe' in champs)) champs.rpe = null;
    if (!('cadenceMoyenne' in champs)) champs.cadenceMoyenne = null;
    if (!('empreinteFichier' in champs)) champs.empreinteFichier = null;
    if (!('tours' in champs)) champs.tours = null;
    if (!('passages' in champs)) champs.passages = null;
    if (!('traceGps' in champs)) champs.traceGps = null;
    if (!('traceMasquee' in champs)) champs.traceMasquee = false;
    if (!('debutLe' in champs)) champs.debutLe = null;
    if (!('fuseau' in champs)) champs.fuseau = null;
    if (!('sport' in champs)) champs.sport = 'course';
    if (!('terrain' in champs)) champs.terrain = null;
    if (!('sourceExterne' in champs)) champs.sourceExterne = null;
    if (!('identifiantExterne' in champs)) champs.identifiantExterne = null;
    if (!('versionSource' in champs)) champs.versionSource = null;
    if (!('chiffresCorriges' in champs)) champs.chiffresCorriges = false;
    if (!('distincte' in champs)) champs.distincte = false;
  }
  for (const champs of objets('abonnements')) {
    if (!('evenementLe' in champs)) champs.evenementLe = null;
    if (!('forfait' in champs)) champs.forfait = champs.statut === 'aucun' ? 'free' : 'human-coach';
  }
  for (const champs of objets('profils')) {
    if (!('modulesTermines' in champs)) champs.modulesTermines = '';
  }
  return brut;
}

/**
 * Écrit des données dans un dossier qui n'a pas encore de fichier de données, par l'adaptateur JSON. Le fichier n'est
 * écrit que si les empreintes de l'objet construit égalent celles de la source ; il est relu et comparé ensuite.
 */
export async function ecrireDonneesJson(donnees: unknown, dossier: string): Promise<ResultatTransfert> {
  const { analyse, source } = exigerAnalysePropre(donnees);
  if (await existe(path.join(dossier, NOM_FICHIER))) {
    throw new ErreurMigration(`Le dossier contient déjà ${NOM_FICHIER} : rien n'a été écrit (aucun écrasement).`);
  }
  const attendues = calculerEmpreintes(source);
  await creerMagasin(dossier).transaction(async (d) => {
    const deja = [d.usagers, d.sessions, d.sorties, d.blocages, d.signalements].some((liste) => liste.length > 0);
    if (deja) throw new ErreurMigration("Le magasin cible n'est pas vide : rien n'a été écrit.");
    await importerDonnees(depotsSurDonnees(d), source);
    const differences = collectionsDifferentes(attendues, calculerEmpreintes(d));
    if (differences.length > 0) {
      throw new ErreurMigration(`Écart avant écriture pour : ${differences.join(', ')}. Rien n'a été écrit.`);
    }
  });
  const relues = calculerEmpreintes(await creerMagasin(dossier).lire());
  const differences = collectionsDifferentes(attendues, relues);
  if (differences.length > 0) {
    throw new ErreurMigration(
      `Le fichier écrit diffère à la relecture pour : ${differences.join(', ')}. Il est conservé pour examen.`,
    );
  }
  return { analyse, empreintes: relues };
}
