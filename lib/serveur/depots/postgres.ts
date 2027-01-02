/**
 * Adaptateur PostgreSQL des dépôts (décision D4). Schéma : db/migrations ; migrations : npm run db:migrer.
 *
 * - Une transaction d'écriture est en READ COMMITTED, avec des verrous de ligne explicites (SELECT … FOR UPDATE)
 *   là où une règle relit avant d'écrire : limite de plans, affectation ouverte, programme, signalement, sortie.
 *   Un interblocage (40P01) ou un échec de sérialisation (40001) rejoue la transaction, au plus trois fois :
 *   une action de transaction ne doit donc rien faire hors de la base (aucun envoi, aucun fichier).
 * - Une lecture passe dans une transaction REPEATABLE READ en lecture seule : toutes ses requêtes voient le même état.
 * - Les conflits d'unicité (23505) deviennent des ErreurConflit, comme dans l'adaptateur JSON.
 * - Les horodatages sont rendus en texte ISO 8601 UTC et les dates calendaires en « AAAA-MM-JJ », comme dans le
 *   fichier : les règles métier voient les mêmes valeurs quel que soit l'adaptateur.
 */

import pg from 'pg';
import { ErreurAcquisitionPostgres, ErreurConnexionPostgres } from '../erreurs';
import {
  exigerBaseOuverte,
  exigerRepriseIntegre,
  exigerVerrouLectureReprise,
} from '../sauvegarde/quarantaine-postgres';
import type { EvenementAudit } from '@/lib/domain/audit';
import type {
  AffectationStockee,
  AvisIncidentStocke,
  BlocageStocke,
  CoachStocke,
  CommentaireStocke,
  ConsentementStocke,
  CourrielStocke,
  DecisionStockee,
  Donnees,
  JetonStocke,
  PlanStocke,
  ProgrammeStocke,
  SessionStockee,
  MessageCoachStocke,
  AlerteSuiviStockee,
  PreferenceRappelStockee,
  RappelEnvoyeStocke,
  SyntheseHebdoStockee,
  ProfilCoureurStocke,
  SignalementStocke,
  SortieStockee,
  StatutCourriel,
  UsagerStocke,
  AbonnementStocke,
  EvenementPaiementStocke,
} from '../modele';
import { STATUTS_COURRIEL } from '../modele';
import { depotsDecritsPostgres, lireTablesDecrites } from './decrites-postgres';
import { ErreurConflit, type Depots, type OptionsLecture, type Stockage } from './types';

/** Dernière migration attendue par ce code (db/migrations). Un test vérifie qu'elle suit le dossier. */
export const VERSION_SCHEMA = '0043';

/** Premier entier des verrous consultatifs de la limitation des tentatives (le second vient de la clé). */
const CLASSE_VERROU_LIMITATION = 726_120_261;

const OID_DATE = 1082;
const OID_TIMESTAMPTZ = 1184;
const ESSAIS_TRANSACTION = 3;
const CODES_A_REJOUER = new Set(['40001', '40P01']);

const lireTimestamptz = pg.types.getTypeParser(OID_TIMESTAMPTZ, 'text') as (valeur: string) => Date;

/** Analyseurs de types de l'adaptateur, passés à chaque requête : ils ne dépendent pas de la configuration du pool. */
const TYPES = {
  getTypeParser: ((oid: number, format?: 'text' | 'binary') => {
    if (oid === OID_DATE) return (valeur: string) => valeur;
    if (oid === OID_TIMESTAMPTZ) return (valeur: string) => lireTimestamptz(valeur).toISOString();
    return pg.types.getTypeParser(oid, format);
  }) as typeof pg.types.getTypeParser,
};

type Client = pg.ClientBase;

async function requete<T extends object = Record<string, unknown>>(
  client: Client,
  texte: string,
  valeurs: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  try {
    return await client.query<T>({ text: texte, values: valeurs, types: TYPES });
  } catch (erreur) {
    if (erreur instanceof pg.DatabaseError && erreur.code === '23505') {
      throw new ErreurConflit(erreur.constraint ?? 'unicite');
    }
    throw erreur;
  }
}

async function lignes<T extends object>(client: Client, texte: string, valeurs: unknown[] = []): Promise<T[]> {
  return (await requete<T>(client, texte, valeurs)).rows;
}

async function ligne<T extends object>(client: Client, texte: string, valeurs: unknown[] = []): Promise<T | null> {
  return (await requete<T>(client, texte, valeurs)).rows[0] ?? null;
}

function verrou(options?: OptionsLecture): string {
  return options?.verrouiller ? ' FOR UPDATE' : '';
}

/** Construit « col1 = $2, col2 = $3 » pour les champs fournis (le $1 est l'identifiant). */
function champsAMettreAJour(champs: Record<string, unknown>, colonnes: Record<string, string>): [string, unknown[]] {
  const morceaux: string[] = [];
  const valeurs: unknown[] = [];
  for (const [cle, colonne] of Object.entries(colonnes)) {
    if (champs[cle] === undefined) continue;
    valeurs.push(champs[cle]);
    morceaux.push(`${colonne} = $${valeurs.length + 1}`);
  }
  return [morceaux.join(', '), valeurs];
}

const COLONNES_USAGER = `id, pseudo, pseudo_normalise AS "pseudoNormalise", prenom, courriel, mot_de_passe AS "motDePasse",
  profil_public AS "profilPublic", biographie, cree_le AS "creeLe", politique_version AS "politiqueVersion",
  consentement_le AS "consentementLe", courriel_verifie_le AS "courrielVerifieLe", langue, pays,
  age_minimum AS "ageMinimum", courriel_en_attente AS "courrielEnAttente",
  courriel_en_attente_le AS "courrielEnAttenteLe",
  second_facteur_secret AS "secondFacteurSecret", second_facteur_codes AS "secondFacteurCodes",
  second_facteur_active_le AS "secondFacteurActiveLe", second_facteur_dernier_pas AS "secondFacteurDernierPas"`;

const COLONNES_JETON = `empreinte, type_jeton AS "type", usager_id AS "usagerId", cree_le AS "creeLe",
  expire_le AS "expireLe", utilise_le AS "utiliseLe", courriel_a_retablir AS "courrielARetablir"`;

const COLONNES_COURRIEL = `id, modele, usager_id AS "usagerId", cree_le AS "creeLe", a_envoyer_le AS "aEnvoyerLe",
  perime_le AS "perimeLe", statut, tentatives, verrouille_le AS "verrouilleLe", traite_le AS "traiteLe", erreur,
  destinataire, avis_id AS "avisId"`;

const COLONNES_AVIS = `id, cree_le AS "creeLe", statut, cible, destinataires, contenu, envoye_le AS "envoyeLe", nombre`;

const COLONNES_SESSION = `empreinte, usager_id AS "usagerId", cree_le AS "creeLe", expire_le AS "expireLe"`;

const COLONNES_SORTIE = `id, auteur_id AS "auteurId", date_sortie AS "date", type_sortie AS "type", titre,
  distance_m AS "distanceM", duree_s AS "dureeS", denivele_m AS "deniveleM", notes, fc_moyenne AS "fcMoyenne",
  fc_max AS "fcMax", cadence_moyenne AS "cadenceMoyenne", empreinte_fichier AS "empreinteFichier",
  tours_json AS "tours", passages_json AS "passages", ressenti, rpe, trace_gps_json AS "traceGps", trace_masquee AS "traceMasquee",
  debut_le AS "debutLe", fuseau, sport, terrain, source_externe AS "sourceExterne",
  identifiant_externe AS "identifiantExterne", version_source AS "versionSource",
  chiffres_corriges AS "chiffresCorriges", distincte, origine, partage, partage_le AS "partageLe", masquee,
  cree_le AS "creeLe", modifie_le AS "modifieLe", affectation_id AS "affectationId",
  accords_notes AS "accordsNotes"`;

const COLONNES_PROFIL = `usager_id AS "usagerId", discipline, objectif, niveau, volume_hebdo_min AS "volumeHebdoMin",
  disponibilites, historique, mis_a_jour_le AS "misAJourLe", modules_termines AS "modulesTermines"`;

const COLONNES_ABONNEMENT = `usager_id AS "usagerId", statut, client_stripe AS "clientStripe",
  abonnement_stripe AS "abonnementStripe", mis_a_jour_le AS "misAJourLe", evenement_le AS "evenementLe",
  forfait`;

const COLONNES_EVENEMENT_PAIEMENT = `id, type_evenement AS "typeEvenement", recu_le AS "recuLe"`;

const COLONNES_MESSAGE = `id, athlete_id AS "athleteId", coach_id AS "coachId", auteur_id AS "auteurId", texte,
  cree_le AS "creeLe", alerte_code AS "alerteCode", affectation_id AS "affectationId",
  consentement_id AS "consentementId"`;

const COLONNES_SYNTHESE = `usager_id AS "usagerId", fin::text AS fin, seances_rpe AS "seancesRpe", charge, suffisant,
  calcule_le AS "calculeLe"`;

const COLONNES_ALERTE = `id, athlete_id AS "athleteId", code, statut, fenetre_fin::text AS "fenetreFin", detail,
  detectee_le AS "detecteeLe", decidee_le AS "decideeLe", motif_decision AS "motifDecision",
  affectation_id AS "affectationId", consentement_id AS "consentementId"`;

const COLONNES_BILAN = `athlete_id AS "athleteId", date_bilan::text AS "dateBilan", fatigue, sommeil_min AS "sommeilMin",
  qualite_sommeil AS "qualiteSommeil", note, saisi_le AS "saisiLe", affectation_id AS "affectationId",
  consentement_id AS "consentementId"`;

const COLONNES_PREFERENCE = `usager_id AS "usagerId", actif, delai_jours AS "delaiJours", mis_a_jour_le AS "misAJourLe"`;

const COLONNES_RAPPEL = `id, usager_id AS "usagerId", cree_le AS "creeLe", lu_le AS "luLe", motif`;

const COLONNES_BLOCAGE = `auteur_id AS "auteurId", cible_id AS "cibleId", cree_le AS "creeLe"`;

const COLONNES_SIGNALEMENT = `id, signale_par_id AS "signaleParId", cible_type AS "cibleType", cible_id AS "cibleId",
  sortie_id AS "sortieId", motif, precision_saisie AS "precision", cree_le AS "creeLe", statut,
  cible_supprimee AS "cibleSupprimee", ferme_le AS "fermeLe"`;

const COLONNES_AUDIT = `id, cree_le AS "creeLe", action, acteur_id AS "acteurId", acteur_role AS "acteurRole",
  cible_type AS "cibleType", cible_id AS "cibleId", signalement_id AS "signalementId"`;

const COLONNES_PLAN = `id, usager_id AS "usagerId", cree_le AS "creeLe", titre, plan,
  affectation_id AS "affectationId"`;

const COLONNES_COACH = `usager_id AS "usagerId", accorde_le AS "accordeLe", accorde_par_id AS "accordeParId"`;

const COLONNES_AFFECTATION = `id, coach_id AS "coachId", athlete_id AS "athleteId", statut, proposee_le AS "proposeeLe",
  proposee_par_id AS "proposeeParId", repondue_le AS "repondueLe", terminee_le AS "termineeLe"`;

const COLONNES_PROGRAMME = `id, coach_id AS "coachId", athlete_id AS "athleteId", titre, contenu, statut,
  cree_le AS "creeLe", modifie_le AS "modifieLe", publie_le AS "publieLe", affectation_id AS "affectationId"`;

const COLONNES_CONSENTEMENT = `id, usager_id AS "usagerId", type_consentement AS "type", version, langue,
  accorde_le AS "accordeLe", retire_le AS "retireLe", cause_fin AS "causeFin"`;

const COLONNES_DECISION = `id, signalement_id AS "signalementId", cible_type AS "cibleType", cible_id AS "cibleId",
  sortie_id AS "sortieId", auteur_id AS "auteurId", regle, explication, decide_le AS "decideLe", etat,
  levee_le AS "leveeLe", contestation, contestation_texte AS "contestationTexte", conteste_le AS "contesteLe", reponse,
  repondu_le AS "reponduLe", pseudo_remplace AS "pseudoRemplace", ancien_pseudo AS "ancienPseudo",
  pseudo_attribue AS "pseudoAttribue", presentation_retiree AS "presentationRetiree",
  ancienne_presentation AS "anciennePresentation"`;

// Clubs, challenges entre membres et événements : lus par leur dépôt et par lireToutesLesDonnees. Une colonne oubliée
// dans l'un des deux ferait perdre une donnée en silence à une sauvegarde ou à une migration.
const COLONNES_CLUB = `id, nom, description, createur_id AS "createurId", cree_le AS "creeLe", masque, slug, acces,
  publication, fuseau`;

const COLONNES_CLUB_MEMBRE = 'club_id AS "clubId", usager_id AS "usagerId", role, rejoint_le AS "rejointLe", avis';

const COLONNES_CHALLENGE = `id, club_id AS "clubId", titre, description, debut::text AS debut, fin::text AS fin,
  createur_id AS "createurId", cree_le AS "creeLe", masque`;

const COLONNES_CHALLENGE_PARTICIPANT =
  'challenge_id AS "challengeId", usager_id AS "usagerId", rejoint_le AS "rejointLe"';

const COLONNES_EVENEMENT_SPORTIF = `id, titre, lieu, debut_le::text AS "debutLe", description,
  createur_id AS "createurId", cree_le AS "creeLe", masque, club_id AS "clubId", heure, fuseau, annule_le AS "annuleLe",
  rappele_le AS "rappeleLe"`;

const COLONNES_EVENEMENT_PARTICIPANT =
  'evenement_id AS "evenementId", usager_id AS "usagerId", rejoint_le AS "rejointLe", reponse';

type LigneSortie = Omit<SortieStockee, 'bravos' | 'commentaires'>;

const COLONNES_COMMENTAIRE = `sortie_id AS "sortieId", id, auteur_id AS "auteurId", texte, cree_le AS "creeLe", masque,
  suspendu_le AS "suspenduLe"`;

/** Complète des sorties avec leurs bravos et leurs commentaires, dans l'ordre d'ajout. */
async function completerSorties(client: Client, sorties: LigneSortie[]): Promise<SortieStockee[]> {
  if (sorties.length === 0) return [];
  const ids = sorties.map((s) => s.id);
  const bravos = await lignes<{ sortieId: string; usagerId: string }>(
    client,
    'SELECT sortie_id AS "sortieId", usager_id AS "usagerId" FROM bravos WHERE sortie_id = ANY($1) ORDER BY ordre',
    [ids],
  );
  const commentaires = await lignes<CommentaireStocke & { sortieId: string }>(
    client,
    `SELECT ${COLONNES_COMMENTAIRE} FROM commentaires WHERE sortie_id = ANY($1) ORDER BY ordre`,
    [ids],
  );
  return assemblerSorties(sorties, bravos, commentaires);
}

/** Range bravos et commentaires sous leur sortie, en gardant leur ordre (un seul passage sur chaque liste). */
function assemblerSorties(
  sorties: LigneSortie[],
  bravos: { sortieId: string; usagerId: string }[],
  commentaires: (CommentaireStocke & { sortieId: string })[],
): SortieStockee[] {
  const bravosParSortie = new Map<string, string[]>();
  for (const b of bravos) {
    const liste = bravosParSortie.get(b.sortieId);
    if (liste) liste.push(b.usagerId);
    else bravosParSortie.set(b.sortieId, [b.usagerId]);
  }
  const commentairesParSortie = new Map<string, CommentaireStocke[]>();
  for (const { sortieId, ...commentaire } of commentaires) {
    const liste = commentairesParSortie.get(sortieId);
    if (liste) liste.push(commentaire);
    else commentairesParSortie.set(sortieId, [commentaire]);
  }
  return sorties.map((s) => ({
    ...s,
    bravos: bravosParSortie.get(s.id) ?? [],
    commentaires: commentairesParSortie.get(s.id) ?? [],
  }));
}

/**
 * Toutes les données, dans l'ordre d'insertion et sous la forme du fichier JSON : sert à l'outil de migration (A2.5),
 * pour vérifier un import par relecture et pour revenir au fichier. À appeler dans une transaction (lecture cohérente).
 */
export async function lireToutesLesDonnees(client: Client): Promise<Donnees> {
  const tout = <T extends object>(colonnes: string, table: string) =>
    lignes<T>(client, `SELECT ${colonnes} FROM ${table} ORDER BY ordre`);
  const usagers = await tout<UsagerStocke>(COLONNES_USAGER, 'usagers');
  const sessions = await tout<SessionStockee>(COLONNES_SESSION, 'sessions');
  const lignesSorties = await tout<LigneSortie>(COLONNES_SORTIE, 'sorties');
  const bravos = await tout<{ sortieId: string; usagerId: string }>(
    'sortie_id AS "sortieId", usager_id AS "usagerId"',
    'bravos',
  );
  const commentaires = await tout<CommentaireStocke & { sortieId: string }>(COLONNES_COMMENTAIRE, 'commentaires');
  return {
    version: 1,
    usagers,
    sessions,
    sorties: assemblerSorties(lignesSorties, bravos, commentaires),
    blocages: await tout<BlocageStocke>(COLONNES_BLOCAGE, 'blocages'),
    signalements: await tout<SignalementStocke>(COLONNES_SIGNALEMENT, 'signalements'),
    audit: await tout<EvenementAudit>(COLONNES_AUDIT, 'evenements_audit'),
    plans: await tout<PlanStocke>(COLONNES_PLAN, 'plans_enregistres'),
    coachs: await tout<CoachStocke>(COLONNES_COACH, 'coachs'),
    affectations: await tout<AffectationStockee>(COLONNES_AFFECTATION, 'affectations'),
    programmes: await tout<ProgrammeStocke>(COLONNES_PROGRAMME, 'programmes'),
    jetons: await tout<JetonStocke>(COLONNES_JETON, 'jetons'),
    courriels: await tout<CourrielStocke>(COLONNES_COURRIEL, 'courriels'),
    consentements: await tout<ConsentementStocke>(COLONNES_CONSENTEMENT, 'consentements'),
    decisions: await tout<DecisionStockee>(COLONNES_DECISION, 'decisions_moderation'),
    avisIncidents: await tout<AvisIncidentStocke>(COLONNES_AVIS, 'avis_incidents'),
    profils: await tout<ProfilCoureurStocke>(COLONNES_PROFIL, 'profils_coureur'),
    abonnements: await tout<AbonnementStocke>(COLONNES_ABONNEMENT, 'abonnements'),
    evenementsPaiement: await tout<EvenementPaiementStocke>(COLONNES_EVENEMENT_PAIEMENT, 'evenements_paiement'),
    messagesCoach: await tout<MessageCoachStocke>(COLONNES_MESSAGE, 'messages_coach'),
    synthesesHebdo: await tout<SyntheseHebdoStockee>(COLONNES_SYNTHESE, 'syntheses_hebdo'),
    alertesSuivi: await tout<AlerteSuiviStockee>(COLONNES_ALERTE, 'alertes_suivi'),
    preferencesRappels: await tout<PreferenceRappelStockee>(COLONNES_PREFERENCE, 'preferences_rappels'),
    rappelsEnvoyes: await tout<RappelEnvoyeStocke>(COLONNES_RAPPEL, 'rappels_envoyes'),
    bilansRecuperation: await tout(COLONNES_BILAN, 'bilans_recuperation'),
    clubs: await tout(COLONNES_CLUB, 'clubs'),
    clubMembres: await tout(COLONNES_CLUB_MEMBRE, 'club_membres'),
    challenges: await tout(COLONNES_CHALLENGE, 'challenges'),
    challengeParticipants: await tout(COLONNES_CHALLENGE_PARTICIPANT, 'challenge_participants'),
    evenementsSportifs: await tout(COLONNES_EVENEMENT_SPORTIF, 'evenements_sportifs'),
    evenementParticipants: await tout(COLONNES_EVENEMENT_PARTICIPANT, 'evenement_participants'),
    ...(await lireTablesDecrites((texte, valeurs) => requete(client, texte, valeurs))),
  };
}

/** Messages de la file par statut, parmi ceux qui remplissent la condition (tous les statuts sont présents). */
async function compterParStatut(
  client: Client,
  condition: string,
  valeurs: unknown[],
): Promise<Record<StatutCourriel, number>> {
  const rangs = await lignes<{ statut: StatutCourriel; nombre: string }>(
    client,
    `SELECT statut, count(*) AS nombre FROM courriels WHERE ${condition} GROUP BY statut`,
    valeurs,
  );
  const compte = Object.fromEntries(STATUTS_COURRIEL.map((statut) => [statut, 0])) as Record<StatutCourriel, number>;
  for (const rang of rangs) compte[rang.statut] = Number(rang.nombre);
  return compte;
}

async function sortiesOu(client: Client, condition: string, valeurs: unknown[]): Promise<SortieStockee[]> {
  const brutes = await lignes<LigneSortie>(
    client,
    `SELECT ${COLONNES_SORTIE} FROM sorties WHERE ${condition} ORDER BY ordre`,
    valeurs,
  );
  return completerSorties(client, brutes);
}

async function insererCommentaire(client: Client, sortieId: string, c: CommentaireStocke): Promise<void> {
  // Comme dans le fichier : sans effet si la sortie n'existe plus.
  await requete(
    client,
    `INSERT INTO commentaires (id, sortie_id, auteur_id, texte, cree_le, masque, suspendu_le)
     SELECT $1, $2, $3, $4, $5, $6, $7 WHERE EXISTS (SELECT 1 FROM sorties WHERE id = $2)`,
    [c.id, sortieId, c.auteurId, c.texte, c.creeLe, c.masque, c.suspenduLe],
  );
}

async function insererBravo(client: Client, sortieId: string, usagerId: string): Promise<void> {
  await requete(
    client,
    `INSERT INTO bravos (sortie_id, usager_id)
     SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM sorties WHERE id = $1)
     ON CONFLICT DO NOTHING`,
    [sortieId, usagerId],
  );
}

/** Dépôts liés à une connexion : toutes leurs requêtes passent dans la transaction ouverte sur `client`. */
export function depotsSurClient(client: Client): Depots {
  return {
    usagers: {
      parId: (id, options) =>
        ligne<UsagerStocke>(client, `SELECT ${COLONNES_USAGER} FROM usagers WHERE id = $1${verrou(options)}`, [id]),
      parIds: (ids) =>
        lignes<UsagerStocke>(client, `SELECT ${COLONNES_USAGER} FROM usagers WHERE id = ANY($1) ORDER BY ordre`, [
          [...ids],
        ]),
      parCourriel: (courriel) =>
        ligne<UsagerStocke>(client, `SELECT ${COLONNES_USAGER} FROM usagers WHERE courriel = $1`, [courriel]),
      parPseudoNormalise: (pseudoNormalise) =>
        ligne<UsagerStocke>(client, `SELECT ${COLONNES_USAGER} FROM usagers WHERE pseudo_normalise = $1`, [
          pseudoNormalise,
        ]),
      async verrouiller(id, options) {
        const mode = options?.sansCle ? 'FOR NO KEY UPDATE' : 'FOR UPDATE';
        return (await requete(client, `SELECT 1 FROM usagers WHERE id = $1 ${mode}`, [id])).rowCount === 1;
      },
      async inserer(u) {
        await requete(
          client,
          `INSERT INTO usagers (id, pseudo, pseudo_normalise, prenom, courriel, mot_de_passe, profil_public, biographie, cree_le,
             politique_version, consentement_le, courriel_verifie_le, langue, pays, age_minimum, courriel_en_attente,
             courriel_en_attente_le, second_facteur_secret, second_facteur_codes, second_facteur_active_le,
             second_facteur_dernier_pas)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
          [
            u.id,
            u.pseudo,
            u.pseudoNormalise,
            u.prenom ?? '',
            u.courriel,
            u.motDePasse,
            u.profilPublic,
            u.biographie,
            u.creeLe,
            u.politiqueVersion,
            u.consentementLe,
            u.courrielVerifieLe,
            u.langue,
            u.pays,
            u.ageMinimum,
            u.courrielEnAttente,
            u.courrielEnAttenteLe,
            u.secondFacteurSecret,
            u.secondFacteurCodes,
            u.secondFacteurActiveLe,
            u.secondFacteurDernierPas,
          ],
        );
      },
      async modifierProfil(id, champs) {
        await requete(
          client,
          `UPDATE usagers SET pseudo = $2, pseudo_normalise = $3, biographie = $4, profil_public = $5,
             prenom = COALESCE($6, prenom) WHERE id = $1`,
          [id, champs.pseudo, champs.pseudoNormalise, champs.biographie, champs.profilPublic, champs.prenom ?? null],
        );
      },
      async modifierMotDePasse(id, motDePasse) {
        await requete(client, 'UPDATE usagers SET mot_de_passe = $2 WHERE id = $1', [id, motDePasse]);
      },
      async marquerCourrielVerifie(id, instant) {
        await requete(client, 'UPDATE usagers SET courriel_verifie_le = $2 WHERE id = $1', [id, instant]);
      },
      async definirCourrielEnAttente(id, courriel, instant) {
        await requete(
          client,
          'UPDATE usagers SET courriel_en_attente = $2, courriel_en_attente_le = $3 WHERE id = $1',
          [id, courriel, instant],
        );
      },
      async remplacerCourriel(id, courriel, verifieLe) {
        await requete(
          client,
          `UPDATE usagers SET courriel = $2, courriel_verifie_le = $3, courriel_en_attente = NULL,
             courriel_en_attente_le = NULL
           WHERE id = $1`,
          [id, courriel, verifieLe],
        );
      },
      async purgerCourrielsEnAttente(avant) {
        return (
          (
            await requete(
              client,
              `UPDATE usagers SET courriel_en_attente = NULL, courriel_en_attente_le = NULL
               WHERE courriel_en_attente_le < $1`,
              [avant.toISOString()],
            )
          ).rowCount ?? 0
        );
      },
      async modifierLangue(id, langue) {
        await requete(client, 'UPDATE usagers SET langue = $2 WHERE id = $1', [id, langue]);
      },
      async compter() {
        const resultat = await ligne<{ nombre: string }>(client, 'SELECT count(*) AS nombre FROM usagers');
        return Number(resultat?.nombre ?? 0);
      },
      async identifiants() {
        const rangs = await lignes<{ id: string }>(client, 'SELECT id FROM usagers ORDER BY ordre');
        return rangs.map((rang) => rang.id);
      },
      inscritsDepuis: (depuis) =>
        lignes(
          client,
          `SELECT id, cree_le AS "creeLe", courriel_verifie_le IS NOT NULL AS confirme
           FROM usagers WHERE cree_le >= $1 ORDER BY ordre`,
          [depuis],
        ),
      async accepterPolitique(id, version, instant) {
        await requete(client, 'UPDATE usagers SET politique_version = $2, consentement_le = $3 WHERE id = $1', [
          id,
          version,
          instant,
        ]);
      },
      async definirSecondFacteur(id, secret, codes, activeLe, dernierPas) {
        await requete(
          client,
          `UPDATE usagers SET second_facteur_secret = $2, second_facteur_codes = $3, second_facteur_active_le = $4,
             second_facteur_dernier_pas = $5
           WHERE id = $1`,
          [id, secret, codes, activeLe, dernierPas],
        );
      },
      async supprimer(id) {
        await requete(client, 'DELETE FROM usagers WHERE id = $1', [id]);
      },
    },

    sessions: {
      parEmpreinte: (empreinte) =>
        ligne<SessionStockee>(client, `SELECT ${COLONNES_SESSION} FROM sessions WHERE empreinte = $1`, [empreinte]),
      async inserer(s) {
        await requete(
          client,
          'INSERT INTO sessions (empreinte, usager_id, cree_le, expire_le) VALUES ($1, $2, $3, $4)',
          [s.empreinte, s.usagerId, s.creeLe, s.expireLe],
        );
      },
      async supprimerParEmpreinte(empreinte) {
        await requete(client, 'DELETE FROM sessions WHERE empreinte = $1', [empreinte]);
      },
      async supprimerExpirees(maintenant) {
        await requete(client, 'DELETE FROM sessions WHERE expire_le <= $1', [maintenant.toISOString()]);
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM sessions WHERE usager_id = $1', [usagerId]);
      },
      async supprimerToutes() {
        return (await requete(client, 'DELETE FROM sessions')).rowCount ?? 0;
      },
    },

    sorties: {
      async parId(id, options) {
        const brute = await ligne<LigneSortie>(
          client,
          `SELECT ${COLONNES_SORTIE} FROM sorties WHERE id = $1${verrou(options)}`,
          [id],
        );
        return brute ? ((await completerSorties(client, [brute]))[0] ?? null) : null;
      },
      parIds: (ids) => sortiesOu(client, 'id = ANY($1)', [[...ids]]),
      deAuteur: (auteurId) => sortiesOu(client, 'auteur_id = $1', [auteurId]),
      deAuteurDepuis: (auteurId, jour) => sortiesOu(client, 'auteur_id = $1 AND date_sortie >= $2', [auteurId, jour]),
      pourRapportChargeVolumeDe: (auteurId) =>
        lignes(
          client,
          `SELECT id, date_sortie::text AS date, debut_le AS "debutLe", distance_m AS "distanceM",
             duree_s AS "dureeS", rpe, sport, origine, distincte,
             empreinte_fichier AS "empreinteFichier", cree_le AS "creeLe"
           FROM sorties WHERE auteur_id = $1 AND origine <> 'strava' ORDER BY ordre`,
          [auteurId],
        ),
      partagees: () => sortiesOu(client, "partage = 'membres' AND NOT masquee", []),
      distancesPartagees: (auteurIds, debut, fin) =>
        lignes(
          client,
          `SELECT id, auteur_id AS "auteurId", date_sortie::text AS date, debut_le AS "debutLe",
             distance_m AS "distanceM", duree_s AS "dureeS", sport, origine, distincte,
             empreinte_fichier AS "empreinteFichier", cree_le AS "creeLe", partage, masquee
           FROM sorties
           WHERE auteur_id = ANY($1) AND date_sortie BETWEEN $2 AND $3
             AND partage = 'membres' AND NOT masquee AND origine <> 'strava'
           ORDER BY ordre`,
          [[...auteurIds], debut, fin],
        ),
      legeresDe: (auteurId, debut, fin) =>
        lignes(
          client,
          `SELECT id, date_sortie::text AS date, debut_le AS "debutLe", distance_m AS "distanceM", duree_s AS "dureeS",
             sport, terrain, origine, masquee, distincte, empreinte_fichier AS "empreinteFichier", cree_le AS "creeLe"
           FROM sorties WHERE auteur_id = $1 AND date_sortie BETWEEN $2 AND $3 ORDER BY ordre`,
          [auteurId, debut, fin],
        ),
      joursActifs: (debut, fin) =>
        lignes(
          client,
          `SELECT auteur_id AS "auteurId", date_sortie::text AS date,
             coalesce(max(distance_m) FILTER (WHERE sport = 'course'), 0) AS "courseM"
           FROM sorties WHERE date_sortie BETWEEN $1 AND $2 AND origine <> 'strava'
           GROUP BY auteur_id, date_sortie`,
          [debut, fin],
        ),
      commenteesPar: (usagerId) =>
        sortiesOu(client, 'id IN (SELECT sortie_id FROM commentaires WHERE auteur_id = $1)', [usagerId]),
      salueesPar: (usagerId) =>
        sortiesOu(client, 'id IN (SELECT sortie_id FROM bravos WHERE usager_id = $1)', [usagerId]),
      async inserer(s) {
        await requete(
          client,
          `INSERT INTO sorties (id, auteur_id, date_sortie, type_sortie, titre, distance_m, duree_s, denivele_m, notes,
             fc_moyenne, fc_max, cadence_moyenne, empreinte_fichier, tours_json, passages_json, ressenti, rpe,
             trace_gps_json, trace_masquee, origine, partage, partage_le, masquee, cree_le, modifie_le, debut_le, fuseau,
             sport, terrain, source_externe, identifiant_externe, distincte, version_source, chiffres_corriges,
             affectation_id, accords_notes)
           VALUES (${Array.from({ length: 36 }, (_, rang) => `$${rang + 1}`).join(', ')})`,
          [
            s.id,
            s.auteurId,
            s.date,
            s.type,
            s.titre,
            s.distanceM,
            s.dureeS,
            s.deniveleM,
            s.notes,
            s.fcMoyenne,
            s.fcMax,
            s.cadenceMoyenne ?? null,
            s.empreinteFichier ?? null,
            s.tours ? JSON.stringify(s.tours) : null,
            s.passages ? JSON.stringify(s.passages) : null,
            s.ressenti,
            s.rpe,
            s.traceGps ? JSON.stringify(s.traceGps) : null,
            s.traceMasquee === true,
            s.origine,
            s.partage,
            s.partageLe,
            s.masquee,
            s.creeLe,
            s.modifieLe,
            s.debutLe,
            s.fuseau,
            s.sport,
            s.terrain,
            s.sourceExterne,
            s.identifiantExterne,
            s.distincte,
            s.versionSource,
            s.chiffresCorriges,
            s.affectationId ?? null,
            s.accordsNotes ? JSON.stringify(s.accordsNotes) : null,
          ],
        );
        for (const usagerId of s.bravos) await insererBravo(client, s.id, usagerId);
        for (const commentaire of s.commentaires) await insererCommentaire(client, s.id, commentaire);
      },
      async modifier(id, c) {
        await requete(
          client,
          `UPDATE sorties SET date_sortie = $2, type_sortie = $3, titre = $4, distance_m = $5, duree_s = $6,
             denivele_m = $7, notes = $8, ressenti = $9, rpe = $10, modifie_le = $11, debut_le = $12, fuseau = $13,
             sport = $14, terrain = $15, version_source = $16, chiffres_corriges = $17,
             accords_notes = $18
           WHERE id = $1`,
          [
            id,
            c.date,
            c.type,
            c.titre,
            c.distanceM,
            c.dureeS,
            c.deniveleM,
            c.notes,
            c.ressenti,
            c.rpe,
            c.modifieLe,
            c.debutLe,
            c.fuseau,
            c.sport,
            c.terrain,
            c.versionSource,
            c.chiffresCorriges,
            c.accordsNotes ? JSON.stringify(c.accordsNotes) : null,
          ],
        );
      },
      async definirPartage(id, partage, partageLe) {
        await requete(client, 'UPDATE sorties SET partage = $2, partage_le = $3 WHERE id = $1', [
          id,
          partage,
          partageLe,
        ]);
      },
      async definirTrace(id, trace) {
        await requete(client, 'UPDATE sorties SET trace_gps_json = $2, trace_masquee = false WHERE id = $1', [
          id,
          trace ? JSON.stringify(trace) : null,
        ]);
      },
      async definirPassages(id, passages) {
        await requete(client, 'UPDATE sorties SET passages_json = $2 WHERE id = $1', [
          id,
          passages ? JSON.stringify(passages) : null,
        ]);
      },
      async definirMasquee(id, masquee) {
        await requete(client, 'UPDATE sorties SET masquee = $2 WHERE id = $1', [id, masquee]);
      },
      async definirDistincte(id, distincte) {
        await requete(client, 'UPDATE sorties SET distincte = $2 WHERE id = $1', [id, distincte]);
      },
      async parIdentifiantExterne(auteurId, source, identifiant) {
        const trouvees = await sortiesOu(
          client,
          'auteur_id = $1 AND source_externe = $2 AND identifiant_externe = $3',
          [auteurId, source, identifiant],
        );
        return trouvees[0] ?? null;
      },
      async supprimer(id) {
        await requete(client, 'DELETE FROM sorties WHERE id = $1', [id]);
      },
      async supprimerDeAuteur(auteurId) {
        await requete(client, 'DELETE FROM sorties WHERE auteur_id = $1', [auteurId]);
      },
      ajouterBravo: (sortieId, usagerId) => insererBravo(client, sortieId, usagerId),
      async retirerBravo(sortieId, usagerId) {
        await requete(client, 'DELETE FROM bravos WHERE sortie_id = $1 AND usager_id = $2', [sortieId, usagerId]);
      },
      ajouterCommentaire: (sortieId, commentaire) => insererCommentaire(client, sortieId, commentaire),
      async supprimerCommentaire(sortieId, commentaireId) {
        await requete(client, 'DELETE FROM commentaires WHERE sortie_id = $1 AND id = $2', [sortieId, commentaireId]);
      },
      async definirCommentaireMasque(sortieId, commentaireId, masque) {
        await requete(client, 'UPDATE commentaires SET masque = $3 WHERE sortie_id = $1 AND id = $2', [
          sortieId,
          commentaireId,
          masque,
        ]);
      },
      async compterCommentaires({ suspendus, auteurId }) {
        const compte = await ligne<{ n: number }>(
          client,
          `SELECT count(*)::int AS n FROM commentaires
           WHERE (suspendu_le IS NOT NULL) = $1 AND ($2::text IS NULL OR auteur_id = $2)`,
          [suspendus, auteurId ?? null],
        );
        return compte?.n ?? 0;
      },
      async suspendreCommentaires(suspenduLe) {
        const resultat = await requete(client, 'UPDATE commentaires SET suspendu_le = $1 WHERE suspendu_le IS NULL', [
          suspenduLe,
        ]);
        return resultat.rowCount ?? 0;
      },
      async remettreCommentairesDe(usagerId) {
        const resultat = await requete(
          client,
          'UPDATE commentaires SET suspendu_le = NULL WHERE auteur_id = $1 AND suspendu_le IS NOT NULL',
          [usagerId],
        );
        return resultat.rowCount ?? 0;
      },
      async supprimerCommentairesSuspendusDe(usagerId) {
        const effaces = await lignes<{ id: string }>(
          client,
          'DELETE FROM commentaires WHERE auteur_id = $1 AND suspendu_le IS NOT NULL RETURNING id',
          [usagerId],
        );
        return effaces.map((c) => c.id);
      },
      async retirerReactionsDe(usagerId) {
        await requete(client, 'DELETE FROM bravos WHERE usager_id = $1', [usagerId]);
        await requete(client, 'DELETE FROM commentaires WHERE auteur_id = $1', [usagerId]);
      },
      async effacerDonneesSante(auteurId) {
        await requete(
          client,
          `UPDATE sorties SET
             fc_moyenne = NULL,
             fc_max = NULL,
             tours_json = CASE
               WHEN tours_json IS NULL THEN NULL
               ELSE jsonb_build_object(
                 'v', tours_json -> 'v',
                 'items', (
                   SELECT coalesce(jsonb_agg(jsonb_set(elem, '{fcMoyenne}', 'null'::jsonb)), '[]'::jsonb)
                   FROM jsonb_array_elements(tours_json -> 'items') AS elem
                 )
               )
             END
           WHERE auteur_id = $1
             AND (fc_moyenne IS NOT NULL OR fc_max IS NOT NULL OR tours_json IS NOT NULL)`,
          [auteurId],
        );
      },
    },

    blocages: {
      deAuteur: (auteurId) =>
        lignes<BlocageStocke>(client, `SELECT ${COLONNES_BLOCAGE} FROM blocages WHERE auteur_id = $1 ORDER BY ordre`, [
          auteurId,
        ]),
      impliquant: (usagerId) =>
        lignes<BlocageStocke>(
          client,
          `SELECT ${COLONNES_BLOCAGE} FROM blocages WHERE auteur_id = $1 OR cible_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async existe(auteurId, cibleId) {
        const resultat = await requete(client, 'SELECT 1 FROM blocages WHERE auteur_id = $1 AND cible_id = $2', [
          auteurId,
          cibleId,
        ]);
        return resultat.rowCount === 1;
      },
      async inserer(b) {
        await requete(
          client,
          'INSERT INTO blocages (auteur_id, cible_id, cree_le) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [b.auteurId, b.cibleId, b.creeLe],
        );
      },
      async supprimer(auteurId, cibleId) {
        await requete(client, 'DELETE FROM blocages WHERE auteur_id = $1 AND cible_id = $2', [auteurId, cibleId]);
      },
      async supprimerImpliquant(usagerId) {
        await requete(client, 'DELETE FROM blocages WHERE auteur_id = $1 OR cible_id = $1', [usagerId]);
      },
    },

    signalements: {
      tous: () => lignes<SignalementStocke>(client, `SELECT ${COLONNES_SIGNALEMENT} FROM signalements ORDER BY ordre`),
      parId: (id, options) =>
        ligne<SignalementStocke>(
          client,
          `SELECT ${COLONNES_SIGNALEMENT} FROM signalements WHERE id = $1${verrou(options)}`,
          [id],
        ),
      envoyesPar: (usagerId) =>
        lignes<SignalementStocke>(
          client,
          `SELECT ${COLONNES_SIGNALEMENT} FROM signalements WHERE signale_par_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async sortiesSignalees(sortieIds) {
        if (sortieIds.length === 0) return new Set<string>();
        const resultat = await lignes<{ sortie: string }>(
          client,
          `SELECT DISTINCT CASE WHEN cible_type = 'sortie' THEN cible_id ELSE sortie_id END AS sortie
           FROM signalements
           WHERE statut = 'ouvert'
             AND ((cible_type = 'sortie' AND cible_id = ANY($1)) OR (cible_type = 'commentaire' AND sortie_id = ANY($1)))`,
          [[...sortieIds]],
        );
        return new Set(resultat.map((r) => r.sortie));
      },
      async commentairesSignales(commentaireIds) {
        if (commentaireIds.length === 0) return new Set<string>();
        const resultat = await lignes<{ id: string }>(
          client,
          `SELECT DISTINCT cible_id AS id FROM signalements
           WHERE statut = 'ouvert' AND cible_type = 'commentaire' AND cible_id = ANY($1)`,
          [[...commentaireIds]],
        );
        return new Set(resultat.map((r) => r.id));
      },
      async insererSiNouveau(g) {
        const resultat = await requete(
          client,
          `INSERT INTO signalements (id, signale_par_id, cible_type, cible_id, sortie_id, motif, precision_saisie,
             cree_le, statut, cible_supprimee, ferme_le)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (signale_par_id, cible_type, cible_id) WHERE statut = 'ouvert' DO NOTHING`,
          [
            g.id,
            g.signaleParId,
            g.cibleType,
            g.cibleId,
            g.sortieId,
            g.motif,
            g.precision,
            g.creeLe,
            g.statut,
            g.cibleSupprimee,
            g.fermeLe,
          ],
        );
        return resultat.rowCount === 1;
      },
      async fermer(id, statut, fermeLe) {
        await requete(
          client,
          `UPDATE signalements SET statut = $2, ferme_le = $3 WHERE id = $1 AND statut = 'ouvert'`,
          [id, statut, fermeLe],
        );
      },
      async fermerOuvertsSur(cibleType, cibleId, statut, fermeLe) {
        return (
          (
            await requete(
              client,
              `UPDATE signalements SET statut = $3, ferme_le = $4
               WHERE cible_type = $1 AND cible_id = $2 AND statut = 'ouvert'`,
              [cibleType, cibleId, statut, fermeLe],
            )
          ).rowCount ?? 0
        );
      },
      async marquerCiblesSupprimees(cibles) {
        await requete(
          client,
          `UPDATE signalements SET cible_supprimee = true
           WHERE (cible_type = 'membre' AND cible_id = ANY($1))
              OR (cible_type = 'sortie' AND cible_id = ANY($2))
              OR (cible_type = 'commentaire' AND cible_id = ANY($3))
              OR (cible_type = 'club' AND cible_id = ANY($4))
              OR (cible_type = 'challenge' AND cible_id = ANY($5))
              OR (cible_type = 'evenement' AND cible_id = ANY($6))
              OR (cible_type = 'publication' AND cible_id = ANY($7))`,
          [
            [...(cibles.membres ?? [])],
            [...(cibles.sorties ?? [])],
            [...(cibles.commentaires ?? [])],
            [...(cibles.clubs ?? [])],
            [...(cibles.challenges ?? [])],
            [...(cibles.evenements ?? [])],
            [...(cibles.publications ?? [])],
          ],
        );
      },
      async supprimerEnvoyesPar(usagerId) {
        await requete(client, 'DELETE FROM signalements WHERE signale_par_id = $1', [usagerId]);
      },
      async purgerFermesAvant(avant) {
        const resultat = await requete(client, `DELETE FROM signalements WHERE statut <> 'ouvert' AND ferme_le < $1`, [
          avant.toISOString(),
        ]);
        return resultat.rowCount ?? 0;
      },
    },

    audit: {
      async inserer(e: EvenementAudit) {
        await requete(
          client,
          `INSERT INTO evenements_audit (id, cree_le, action, acteur_id, acteur_role, cible_type, cible_id,
             signalement_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [e.id, e.creeLe, e.action, e.acteurId, e.acteurRole, e.cibleType, e.cibleId, e.signalementId],
        );
      },
      recents: (limite) =>
        lignes<EvenementAudit>(
          client,
          `SELECT ${COLONNES_AUDIT} FROM evenements_audit ORDER BY cree_le DESC, ordre DESC LIMIT $1`,
          [limite],
        ),
      suppressionsDeComptes: () =>
        lignes<EvenementAudit>(
          client,
          `SELECT ${COLONNES_AUDIT} FROM evenements_audit WHERE action = 'compte.supprimer' ORDER BY cree_le, ordre`,
        ),
      async purgerAvant(avant) {
        const resultat = await requete(client, 'DELETE FROM evenements_audit WHERE cree_le < $1', [
          avant.toISOString(),
        ]);
        return resultat.rowCount ?? 0;
      },
    },

    plans: {
      de: (usagerId) =>
        lignes<PlanStocke>(
          client,
          `SELECT ${COLONNES_PLAN} FROM plans_enregistres WHERE usager_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      parIdDe: (usagerId, planId) =>
        ligne<PlanStocke>(client, `SELECT ${COLONNES_PLAN} FROM plans_enregistres WHERE id = $1 AND usager_id = $2`, [
          planId,
          usagerId,
        ]),
      async compterDe(usagerId) {
        const resultat = await ligne<{ n: number }>(
          client,
          'SELECT count(*)::int AS n FROM plans_enregistres WHERE usager_id = $1',
          [usagerId],
        );
        return resultat?.n ?? 0;
      },
      async inserer(p) {
        await requete(
          client,
          `INSERT INTO plans_enregistres (id, usager_id, cree_le, titre, plan, affectation_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [p.id, p.usagerId, p.creeLe, p.titre, JSON.stringify(p.plan), p.affectationId ?? null],
        );
      },
      async modifier(id, champs) {
        await requete(client, 'UPDATE plans_enregistres SET titre = $2, plan = $3 WHERE id = $1', [
          id,
          champs.titre,
          JSON.stringify(champs.plan),
        ]);
      },
      async supprimer(id) {
        await requete(client, 'DELETE FROM plans_enregistres WHERE id = $1', [id]);
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM plans_enregistres WHERE usager_id = $1', [usagerId]);
      },
    },

    coachs: {
      parUsager: (usagerId) =>
        ligne<CoachStocke>(client, `SELECT ${COLONNES_COACH} FROM coachs WHERE usager_id = $1`, [usagerId]),
      tous: () => lignes<CoachStocke>(client, `SELECT ${COLONNES_COACH} FROM coachs ORDER BY ordre`),
      async inserer(c) {
        const resultat = await requete(
          client,
          'INSERT INTO coachs (usager_id, accorde_le, accorde_par_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [c.usagerId, c.accordeLe, c.accordeParId],
        );
        return resultat.rowCount === 1;
      },
      async supprimer(usagerId) {
        await requete(client, 'DELETE FROM coachs WHERE usager_id = $1', [usagerId]);
      },
    },

    affectations: {
      parId: (id, options) =>
        ligne<AffectationStockee>(
          client,
          `SELECT ${COLONNES_AFFECTATION} FROM affectations WHERE id = $1${verrou(options)}`,
          [id],
        ),
      toutes: () =>
        lignes<AffectationStockee>(client, `SELECT ${COLONNES_AFFECTATION} FROM affectations ORDER BY ordre`),
      deAthlete: (athleteId) =>
        lignes<AffectationStockee>(
          client,
          `SELECT ${COLONNES_AFFECTATION} FROM affectations WHERE athlete_id = $1 ORDER BY ordre`,
          [athleteId],
        ),
      deCoach: (coachId) =>
        lignes<AffectationStockee>(
          client,
          `SELECT ${COLONNES_AFFECTATION} FROM affectations WHERE coach_id = $1 ORDER BY ordre`,
          [coachId],
        ),
      impliquant: (usagerId) =>
        lignes<AffectationStockee>(
          client,
          `SELECT ${COLONNES_AFFECTATION} FROM affectations WHERE coach_id = $1 OR athlete_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async inserer(a) {
        await requete(
          client,
          `INSERT INTO affectations (id, coach_id, athlete_id, statut, proposee_le, proposee_par_id, repondue_le,
             terminee_le)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [a.id, a.coachId, a.athleteId, a.statut, a.proposeeLe, a.proposeeParId, a.repondueLe, a.termineeLe],
        );
      },
      async modifier(id, champs) {
        const [ensemble, valeurs] = champsAMettreAJour(champs, {
          statut: 'statut',
          repondueLe: 'repondue_le',
          termineeLe: 'terminee_le',
        });
        if (ensemble === '') return;
        await requete(client, `UPDATE affectations SET ${ensemble} WHERE id = $1`, [id, ...valeurs]);
      },
      async supprimerImpliquant(usagerId) {
        await requete(client, 'DELETE FROM affectations WHERE coach_id = $1 OR athlete_id = $1', [usagerId]);
      },
    },

    programmes: {
      parId: (id, options) =>
        ligne<ProgrammeStocke>(client, `SELECT ${COLONNES_PROGRAMME} FROM programmes WHERE id = $1${verrou(options)}`, [
          id,
        ]),
      dePaire: (coachId, athleteId) =>
        lignes<ProgrammeStocke>(
          client,
          `SELECT ${COLONNES_PROGRAMME} FROM programmes WHERE coach_id = $1 AND athlete_id = $2 ORDER BY ordre`,
          [coachId, athleteId],
        ),
      pourAthlete: (athleteId) =>
        lignes<ProgrammeStocke>(
          client,
          `SELECT ${COLONNES_PROGRAMME} FROM programmes WHERE athlete_id = $1 ORDER BY ordre`,
          [athleteId],
        ),
      deCoach: (coachId) =>
        lignes<ProgrammeStocke>(
          client,
          `SELECT ${COLONNES_PROGRAMME} FROM programmes WHERE coach_id = $1 ORDER BY ordre`,
          [coachId],
        ),
      impliquant: (usagerId) =>
        lignes<ProgrammeStocke>(
          client,
          `SELECT ${COLONNES_PROGRAMME} FROM programmes WHERE coach_id = $1 OR athlete_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async inserer(p) {
        await requete(
          client,
          `INSERT INTO programmes (id, coach_id, athlete_id, titre, contenu, statut, cree_le, modifie_le, publie_le,
             affectation_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            p.id,
            p.coachId,
            p.athleteId,
            p.titre,
            p.contenu,
            p.statut,
            p.creeLe,
            p.modifieLe,
            p.publieLe,
            p.affectationId ?? null,
          ],
        );
      },
      async modifier(id, champs) {
        const [ensemble, valeurs] = champsAMettreAJour(champs, {
          titre: 'titre',
          contenu: 'contenu',
          statut: 'statut',
          modifieLe: 'modifie_le',
          publieLe: 'publie_le',
        });
        if (ensemble === '') return;
        await requete(client, `UPDATE programmes SET ${ensemble} WHERE id = $1`, [id, ...valeurs]);
      },
      async archiverPubliesDePaire(coachId, athleteId, instant) {
        await requete(
          client,
          `UPDATE programmes SET statut = 'archive', modifie_le = $3
           WHERE coach_id = $1 AND athlete_id = $2 AND statut = 'publie'`,
          [coachId, athleteId, instant],
        );
      },
      async supprimerImpliquant(usagerId) {
        await requete(client, 'DELETE FROM programmes WHERE coach_id = $1 OR athlete_id = $1', [usagerId]);
      },
    },

    jetons: {
      parEmpreinte: (empreinte, options) =>
        ligne<JetonStocke>(client, `SELECT ${COLONNES_JETON} FROM jetons WHERE empreinte = $1${verrou(options)}`, [
          empreinte,
        ]),
      async inserer(j) {
        await requete(
          client,
          `INSERT INTO jetons (empreinte, type_jeton, usager_id, cree_le, expire_le, utilise_le, courriel_a_retablir)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [j.empreinte, j.type, j.usagerId, j.creeLe, j.expireLe, j.utiliseLe, j.courrielARetablir],
        );
      },
      async marquerUtilise(empreinte, instant) {
        await requete(client, 'UPDATE jetons SET utilise_le = $2 WHERE empreinte = $1', [empreinte, instant]);
      },
      async supprimer(empreinte) {
        await requete(client, 'DELETE FROM jetons WHERE empreinte = $1', [empreinte]);
      },
      async supprimerNonUtilises(usagerId, type, creesApres) {
        await requete(
          client,
          `DELETE FROM jetons WHERE usager_id = $1 AND type_jeton = $2 AND utilise_le IS NULL
             AND ($3::timestamptz IS NULL OR cree_le > $3)`,
          [usagerId, type, creesApres ?? null],
        );
      },
      async reservations(courriel, maintenant) {
        const trouvees = await lignes<{ usagerId: string }>(
          client,
          `SELECT DISTINCT usager_id AS "usagerId" FROM jetons
           WHERE courriel_a_retablir = $1 AND utilise_le IS NULL AND expire_le > $2`,
          [courriel, maintenant.toISOString()],
        );
        return trouvees.map((l) => l.usagerId);
      },
      de: (usagerId) =>
        lignes<JetonStocke>(
          client,
          `SELECT ${COLONNES_JETON} FROM jetons WHERE usager_id = $1 ORDER BY cree_le, empreinte`,
          [usagerId],
        ),
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM jetons WHERE usager_id = $1', [usagerId]);
      },
      async purgerExpires(avant) {
        return (await requete(client, 'DELETE FROM jetons WHERE expire_le < $1', [avant.toISOString()])).rowCount ?? 0;
      },
    },

    courriels: {
      parId: (id, options) =>
        ligne<CourrielStocke>(client, `SELECT ${COLONNES_COURRIEL} FROM courriels WHERE id = $1${verrou(options)}`, [
          id,
        ]),
      async inserer(c) {
        await requete(
          client,
          `INSERT INTO courriels (id, modele, usager_id, cree_le, a_envoyer_le, perime_le, statut, tentatives,
             verrouille_le, traite_le, erreur, destinataire, avis_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            c.id,
            c.modele,
            c.usagerId,
            c.creeLe,
            c.aEnvoyerLe,
            c.perimeLe,
            c.statut,
            c.tentatives,
            c.verrouilleLe,
            c.traiteLe,
            c.erreur,
            c.destinataire,
            c.avisId,
          ],
        );
      },
      async modifier(id, champs) {
        const [ensemble, valeurs] = champsAMettreAJour(champs, {
          statut: 'statut',
          tentatives: 'tentatives',
          aEnvoyerLe: 'a_envoyer_le',
          verrouilleLe: 'verrouille_le',
          traiteLe: 'traite_le',
          erreur: 'erreur',
          destinataire: 'destinataire',
        });
        if (ensemble === '') return;
        await requete(client, `UPDATE courriels SET ${ensemble} WHERE id = $1`, [id, ...valeurs]);
      },
      prochain: (maintenant, repriseAvant) =>
        ligne<CourrielStocke>(
          client,
          `SELECT ${COLONNES_COURRIEL} FROM courriels
           WHERE (statut = 'en-attente' AND a_envoyer_le <= $1) OR (statut = 'en-cours' AND verrouille_le <= $2)
           ORDER BY a_envoyer_le, ordre
           LIMIT 1
           FOR UPDATE SKIP LOCKED`,
          [maintenant.toISOString(), repriseAvant.toISOString()],
        ),
      async compterDepuis(usagerId, modele, depuis) {
        const resultat = await ligne<{ nombre: string }>(
          client,
          'SELECT count(*) AS nombre FROM courriels WHERE usager_id = $1 AND modele = $2 AND cree_le >= $3',
          [usagerId, modele, depuis.toISOString()],
        );
        return Number(resultat?.nombre ?? 0);
      },
      de: (usagerId) =>
        lignes<CourrielStocke>(
          client,
          `SELECT ${COLONNES_COURRIEL} FROM courriels WHERE usager_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async avisDeChangementVers(courriel) {
        const trouves = await lignes<{ usagerId: string }>(
          client,
          `SELECT DISTINCT usager_id AS "usagerId" FROM courriels
           WHERE modele = 'adresse-modifiee' AND destinataire = $1`,
          [courriel],
        );
        return trouves.map((l) => l.usagerId);
      },
      compterParStatut: () => compterParStatut(client, 'TRUE', []),
      async mettreEnFileAvis({ avisId, usagerIds, creeLe, perimeLe }) {
        // Un message par compte, dans l'ordre des comptes ; ceux de la liste qui n'existent plus sont ignorés.
        return (
          (
            await requete(
              client,
              `INSERT INTO courriels (id, modele, usager_id, cree_le, a_envoyer_le, perime_le, statut, tentatives,
                 avis_id)
               SELECT gen_random_uuid()::text, 'avis-incident', u.id, $2, $2, $3, 'en-attente', 0, $1
               FROM usagers u
               WHERE $4::text[] IS NULL OR u.id = ANY ($4::text[])
               ORDER BY u.ordre`,
              [avisId, creeLe, perimeLe, usagerIds === null ? null : [...usagerIds]],
            )
          ).rowCount ?? 0
        );
      },
      bilanAvis: (avisId) => compterParStatut(client, 'avis_id = $1', [avisId]),
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM courriels WHERE usager_id = $1', [usagerId]);
      },
      async purgerTraites(avant) {
        return (
          (
            await requete(
              client,
              `DELETE FROM courriels
               WHERE statut IN ('envoye', 'echec', 'annule') AND coalesce(traite_le, cree_le) < $1`,
              [avant.toISOString()],
            )
          ).rowCount ?? 0
        );
      },
    },

    consentements: {
      de: (usagerId) =>
        lignes<ConsentementStocke>(
          client,
          `SELECT ${COLONNES_CONSENTEMENT} FROM consentements WHERE usager_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async inserer(c) {
        await requete(
          client,
          `INSERT INTO consentements (id, usager_id, type_consentement, version, langue, accorde_le, retire_le, cause_fin)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [c.id, c.usagerId, c.type, c.version, c.langue, c.accordeLe, c.retireLe, c.causeFin ?? null],
        );
      },
      async retirer(usagerId, type, retireLe, causeFin = null) {
        return (
          (
            await requete(
              client,
              `UPDATE consentements SET retire_le = $3, cause_fin = $4
               WHERE usager_id = $1 AND type_consentement = $2 AND retire_le IS NULL`,
              [usagerId, type, retireLe, causeFin],
            )
          ).rowCount ?? 0
        );
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM consentements WHERE usager_id = $1', [usagerId]);
      },
    },

    decisions: {
      parId: (id, options) =>
        ligne<DecisionStockee>(
          client,
          `SELECT ${COLONNES_DECISION} FROM decisions_moderation WHERE id = $1${verrou(options)}`,
          [id],
        ),
      deAuteur: (auteurId) =>
        lignes<DecisionStockee>(
          client,
          `SELECT ${COLONNES_DECISION} FROM decisions_moderation WHERE auteur_id = $1 ORDER BY ordre`,
          [auteurId],
        ),
      enVigueurSur: (cibleType, cibleId) =>
        ligne<DecisionStockee>(
          client,
          `SELECT ${COLONNES_DECISION} FROM decisions_moderation
           WHERE cible_type = $1 AND cible_id = $2 AND etat = 'en-vigueur' ORDER BY ordre LIMIT 1`,
          [cibleType, cibleId],
        ),
      contestationsOuvertes: () =>
        lignes<DecisionStockee>(
          client,
          `SELECT ${COLONNES_DECISION} FROM decisions_moderation
           WHERE contestation = 'ouverte' ORDER BY conteste_le, ordre`,
        ),
      pseudosRetires: async () =>
        (
          await lignes<{ ancienPseudo: string }>(
            client,
            `SELECT ancien_pseudo AS "ancienPseudo" FROM decisions_moderation
             WHERE pseudo_remplace AND etat = 'en-vigueur' ORDER BY ordre`,
          )
        ).map((x) => x.ancienPseudo),
      async inserer(x) {
        await requete(
          client,
          `INSERT INTO decisions_moderation (id, signalement_id, cible_type, cible_id, sortie_id, auteur_id, regle,
             explication, decide_le, etat, levee_le, contestation, contestation_texte, conteste_le, reponse, repondu_le,
             pseudo_remplace, ancien_pseudo, pseudo_attribue, presentation_retiree, ancienne_presentation)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
          [
            x.id,
            x.signalementId,
            x.cibleType,
            x.cibleId,
            x.sortieId,
            x.auteurId,
            x.regle,
            x.explication,
            x.decideLe,
            x.etat,
            x.leveeLe,
            x.contestation,
            x.contestationTexte,
            x.contesteLe,
            x.reponse,
            x.reponduLe,
            x.pseudoRemplace,
            x.ancienPseudo,
            x.pseudoAttribue,
            x.presentationRetiree,
            x.anciennePresentation,
          ],
        );
      },
      async modifier(id, champs) {
        const [ensemble, valeurs] = champsAMettreAJour(champs, {
          etat: 'etat',
          leveeLe: 'levee_le',
          contestation: 'contestation',
          contestationTexte: 'contestation_texte',
          contesteLe: 'conteste_le',
          reponse: 'reponse',
          reponduLe: 'repondu_le',
          ancienPseudo: 'ancien_pseudo',
          anciennePresentation: 'ancienne_presentation',
        });
        if (ensemble === '') return;
        await requete(client, `UPDATE decisions_moderation SET ${ensemble} WHERE id = $1`, [id, ...valeurs]);
      },
      async supprimerDeAuteur(auteurId) {
        await requete(client, 'DELETE FROM decisions_moderation WHERE auteur_id = $1', [auteurId]);
      },
      async purgerLeveesAvant(avant) {
        const resultat = await requete(
          client,
          `DELETE FROM decisions_moderation
           WHERE etat = 'levee' AND contestation <> 'ouverte' AND levee_le < $1`,
          [avant.toISOString()],
        );
        return resultat.rowCount ?? 0;
      },
      async effacerPresentationsNonContesteesAvant(avant) {
        const resultat = await requete(
          client,
          `UPDATE decisions_moderation SET ancienne_presentation = ''
           WHERE presentation_retiree AND contestation = 'aucune' AND ancienne_presentation <> '' AND decide_le < $1`,
          [avant.toISOString()],
        );
        return resultat.rowCount ?? 0;
      },
    },

    avisIncidents: {
      parId: (id, options) =>
        ligne<AvisIncidentStocke>(
          client,
          `SELECT ${COLONNES_AVIS} FROM avis_incidents WHERE id = $1${verrou(options)}`,
          [id],
        ),
      async inserer(a) {
        await requete(
          client,
          `INSERT INTO avis_incidents (id, cree_le, statut, cible, destinataires, contenu, envoye_le, nombre)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [a.id, a.creeLe, a.statut, a.cible, [...a.destinataires], JSON.stringify(a.contenu), a.envoyeLe, a.nombre],
        );
      },
      async marquerEnvoye(id, envoyeLe, nombre) {
        await requete(
          client,
          `UPDATE avis_incidents SET statut = 'envoye', envoye_le = $2, nombre = $3, destinataires = '{}'
           WHERE id = $1`,
          [id, envoyeLe, nombre],
        );
      },
      async supprimer(id) {
        // Les messages de l'avis partent avec lui (clé étrangère ON DELETE CASCADE).
        await requete(client, 'DELETE FROM avis_incidents WHERE id = $1', [id]);
      },
      recents: (limite) =>
        lignes<AvisIncidentStocke>(
          client,
          `SELECT ${COLONNES_AVIS} FROM avis_incidents ORDER BY cree_le DESC, ordre DESC LIMIT $1`,
          [limite],
        ),
      async purger(brouillonsAvant, envoyesAvant) {
        return (
          (
            await requete(
              client,
              `DELETE FROM avis_incidents
               WHERE (statut = 'brouillon' AND cree_le < $1) OR (statut = 'envoye' AND envoye_le < $2)`,
              [brouillonsAvant.toISOString(), envoyesAvant.toISOString()],
            )
          ).rowCount ?? 0
        );
      },
    },

    profils: {
      de: (usagerId) =>
        ligne<ProfilCoureurStocke>(client, `SELECT ${COLONNES_PROFIL} FROM profils_coureur WHERE usager_id = $1`, [
          usagerId,
        ]),
      dePlusieurs: (ids) =>
        lignes<ProfilCoureurStocke>(
          client,
          `SELECT ${COLONNES_PROFIL} FROM profils_coureur WHERE usager_id = ANY($1) ORDER BY ordre`,
          [[...ids]],
        ),
      async enregistrer(p) {
        await requete(
          client,
          `INSERT INTO profils_coureur (usager_id, discipline, objectif, niveau, volume_hebdo_min, disponibilites,
             historique, mis_a_jour_le, modules_termines)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (usager_id) DO UPDATE SET discipline = EXCLUDED.discipline, objectif = EXCLUDED.objectif,
             niveau = EXCLUDED.niveau, volume_hebdo_min = EXCLUDED.volume_hebdo_min,
             disponibilites = EXCLUDED.disponibilites, historique = EXCLUDED.historique,
             mis_a_jour_le = EXCLUDED.mis_a_jour_le, modules_termines = EXCLUDED.modules_termines`,
          [
            p.usagerId,
            p.discipline,
            p.objectif,
            p.niveau,
            p.volumeHebdoMin,
            p.disponibilites,
            p.historique,
            p.misAJourLe,
            p.modulesTermines,
          ],
        );
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM profils_coureur WHERE usager_id = $1', [usagerId]);
      },
    },

    abonnements: {
      de: (usagerId) =>
        ligne<AbonnementStocke>(client, `SELECT ${COLONNES_ABONNEMENT} FROM abonnements WHERE usager_id = $1`, [
          usagerId,
        ]),
      parClient: (clientStripe) =>
        ligne<AbonnementStocke>(client, `SELECT ${COLONNES_ABONNEMENT} FROM abonnements WHERE client_stripe = $1`, [
          clientStripe,
        ]),
      async enregistrer(a) {
        await requete(
          client,
          `INSERT INTO abonnements (usager_id, statut, client_stripe, abonnement_stripe, mis_a_jour_le, evenement_le, forfait)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (usager_id) DO UPDATE SET statut = EXCLUDED.statut, client_stripe = EXCLUDED.client_stripe,
             abonnement_stripe = EXCLUDED.abonnement_stripe, mis_a_jour_le = EXCLUDED.mis_a_jour_le,
             evenement_le = EXCLUDED.evenement_le, forfait = EXCLUDED.forfait`,
          [
            a.usagerId,
            a.statut,
            a.clientStripe,
            a.abonnementStripe,
            a.misAJourLe,
            a.evenementLe,
            a.forfait ?? (a.statut === 'aucun' ? 'free' : 'human-coach'),
          ],
        );
      },
      lister: () => lignes<AbonnementStocke>(client, `SELECT ${COLONNES_ABONNEMENT} FROM abonnements ORDER BY ordre`),
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM abonnements WHERE usager_id = $1', [usagerId]);
      },
    },

    evenementsPaiement: {
      async noter(e) {
        const resultat = await requete(
          client,
          `INSERT INTO evenements_paiement (id, type_evenement, recu_le) VALUES ($1, $2, $3)
           ON CONFLICT (id) DO NOTHING`,
          [e.id, e.typeEvenement, e.recuLe],
        );
        return (resultat.rowCount ?? 0) > 0;
      },
      async purgerAvant(avant) {
        const resultat = await requete(client, 'DELETE FROM evenements_paiement WHERE recu_le < $1', [
          avant.toISOString(),
        ]);
        return resultat.rowCount ?? 0;
      },
    },

    messagesCoach: {
      duFil: (athleteId, coachId) =>
        lignes<MessageCoachStocke>(
          client,
          `SELECT ${COLONNES_MESSAGE} FROM messages_coach WHERE athlete_id = $1 AND coach_id = $2 ORDER BY ordre`,
          [athleteId, coachId],
        ),
      deAuteur: (auteurId) =>
        lignes<MessageCoachStocke>(
          client,
          `SELECT ${COLONNES_MESSAGE} FROM messages_coach WHERE auteur_id = $1 ORDER BY ordre`,
          [auteurId],
        ),
      recents: (limite) =>
        lignes<MessageCoachStocke>(
          client,
          `SELECT ${COLONNES_MESSAGE} FROM messages_coach ORDER BY cree_le DESC, ordre DESC LIMIT $1`,
          [limite],
        ),
      async inserer(m) {
        await requete(
          client,
          `INSERT INTO messages_coach (id, athlete_id, coach_id, auteur_id, texte, cree_le, alerte_code, affectation_id,
             consentement_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            m.id,
            m.athleteId,
            m.coachId,
            m.auteurId,
            m.texte,
            m.creeLe,
            m.alerteCode,
            m.affectationId ?? null,
            m.consentementId ?? null,
          ],
        );
      },
      async supprimerAutomatiques(athleteId, codes) {
        await requete(client, 'DELETE FROM messages_coach WHERE athlete_id = $1 AND alerte_code = ANY($2)', [
          athleteId,
          [...codes],
        ]);
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM messages_coach WHERE athlete_id = $1 OR coach_id = $1 OR auteur_id = $1', [
          usagerId,
        ]);
      },
    },

    synthesesHebdo: {
      de: (usagerId, fin) =>
        ligne<SyntheseHebdoStockee>(
          client,
          `SELECT ${COLONNES_SYNTHESE} FROM syntheses_hebdo WHERE usager_id = $1 AND fin = $2`,
          [usagerId, fin],
        ),
      deUsager: (usagerId) =>
        lignes<SyntheseHebdoStockee>(
          client,
          `SELECT ${COLONNES_SYNTHESE} FROM syntheses_hebdo WHERE usager_id = $1 ORDER BY fin`,
          [usagerId],
        ),
      async enregistrer(s) {
        await requete(
          client,
          `INSERT INTO syntheses_hebdo (usager_id, fin, seances_rpe, charge, suffisant, calcule_le)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (usager_id, fin) DO UPDATE SET seances_rpe = EXCLUDED.seances_rpe, charge = EXCLUDED.charge,
             suffisant = EXCLUDED.suffisant, calcule_le = EXCLUDED.calcule_le`,
          [s.usagerId, s.fin, s.seancesRpe, s.charge, s.suffisant, s.calculeLe],
        );
      },
      async aActualiser(depuis, limite) {
        const comptes = await lignes<{ id: string }>(
          client,
          `WITH suivis AS (
             SELECT athlete_id AS id FROM affectations WHERE statut = 'active'
             UNION
             SELECT usager_id FROM preferences_rappels WHERE actif
           ), derniers AS (
             SELECT suivis.id, (SELECT max(calcule_le) FROM syntheses_hebdo WHERE usager_id = suivis.id) AS calcule_le
             FROM suivis
           )
           SELECT usagers.id FROM derniers JOIN usagers ON usagers.id = derniers.id
           WHERE derniers.calcule_le IS NULL OR derniers.calcule_le <= $1
           ORDER BY derniers.calcule_le NULLS FIRST, usagers.ordre LIMIT $2`,
          [depuis.toISOString(), limite],
        );
        return comptes.map((compte) => compte.id);
      },
      async purgerAvant(avant) {
        const resultat = await requete(client, 'DELETE FROM syntheses_hebdo WHERE calcule_le < $1', [
          avant.toISOString(),
        ]);
        return resultat.rowCount ?? 0;
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM syntheses_hebdo WHERE usager_id = $1', [usagerId]);
      },
    },

    alertesSuivi: {
      de: (id) => ligne<AlerteSuiviStockee>(client, `SELECT ${COLONNES_ALERTE} FROM alertes_suivi WHERE id = $1`, [id]),
      deAthlete: (athleteId) =>
        lignes<AlerteSuiviStockee>(
          client,
          `SELECT ${COLONNES_ALERTE} FROM alertes_suivi WHERE athlete_id = $1 ORDER BY ordre`,
          [athleteId],
        ),
      ouvertes: () =>
        lignes<AlerteSuiviStockee>(
          client,
          `SELECT ${COLONNES_ALERTE} FROM alertes_suivi WHERE statut IN ('detectee', 'a_valider_coach') ORDER BY ordre`,
        ),
      async inserer(a) {
        await requete(
          client,
          `INSERT INTO alertes_suivi (id, athlete_id, code, statut, fenetre_fin, detail, detectee_le, decidee_le, motif_decision,
             affectation_id, consentement_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            a.id,
            a.athleteId,
            a.code,
            a.statut,
            a.fenetreFin,
            a.detail,
            a.detecteeLe,
            a.decideeLe,
            a.motifDecision,
            a.affectationId ?? null,
            a.consentementId ?? null,
          ],
        );
      },
      async decider(id, statut, decideeLe, motifDecision = null) {
        const resultat = await requete(
          client,
          `UPDATE alertes_suivi SET statut = $2, decidee_le = $3, motif_decision = $4
           WHERE id = $1 AND statut IN ('detectee', 'a_valider_coach')`,
          [id, statut, decideeLe, motifDecision],
        );
        return resultat.rowCount === 1;
      },
      async promouvoir(id) {
        await requete(
          client,
          `UPDATE alertes_suivi SET statut = 'a_valider_coach' WHERE id = $1 AND statut = 'detectee'`,
          [id],
        );
      },
      async rendreDetectees(athleteId) {
        await requete(
          client,
          `UPDATE alertes_suivi SET statut = 'detectee' WHERE athlete_id = $1 AND statut = 'a_valider_coach'`,
          [athleteId],
        );
      },
      async supprimerCodes(athleteId, codes) {
        await requete(client, 'DELETE FROM alertes_suivi WHERE athlete_id = $1 AND code = ANY($2)', [
          athleteId,
          [...codes],
        ]);
      },
      async purgerAvant(avant) {
        const resultat = await requete(client, 'DELETE FROM alertes_suivi WHERE detectee_le < $1', [
          avant.toISOString(),
        ]);
        return resultat.rowCount ?? 0;
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM alertes_suivi WHERE athlete_id = $1', [usagerId]);
      },
    },

    preferencesRappels: {
      de: (usagerId) =>
        ligne<PreferenceRappelStockee>(
          client,
          `SELECT ${COLONNES_PREFERENCE} FROM preferences_rappels WHERE usager_id = $1`,
          [usagerId],
        ),
      async enregistrer(p) {
        await requete(
          client,
          `INSERT INTO preferences_rappels (usager_id, actif, delai_jours, mis_a_jour_le)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (usager_id) DO UPDATE SET actif = EXCLUDED.actif, delai_jours = EXCLUDED.delai_jours,
             mis_a_jour_le = EXCLUDED.mis_a_jour_le`,
          [p.usagerId, p.actif, p.delaiJours, p.misAJourLe],
        );
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM preferences_rappels WHERE usager_id = $1', [usagerId]);
      },
    },

    rappelsEnvoyes: {
      deUsager: (usagerId) =>
        lignes<RappelEnvoyeStocke>(
          client,
          `SELECT ${COLONNES_RAPPEL} FROM rappels_envoyes WHERE usager_id = $1 ORDER BY ordre`,
          [usagerId],
        ),
      async dernier(usagerId) {
        return ligne<RappelEnvoyeStocke>(
          client,
          `SELECT ${COLONNES_RAPPEL} FROM rappels_envoyes WHERE usager_id = $1 ORDER BY cree_le DESC, ordre DESC LIMIT 1`,
          [usagerId],
        );
      },
      async inserer(r) {
        await requete(
          client,
          `INSERT INTO rappels_envoyes (id, usager_id, cree_le, lu_le, motif) VALUES ($1, $2, $3, $4, $5)`,
          [r.id, r.usagerId, r.creeLe, r.luLe, r.motif],
        );
      },
      async marquerLu(id, luLe) {
        await requete(client, 'UPDATE rappels_envoyes SET lu_le = $2 WHERE id = $1 AND lu_le IS NULL', [id, luLe]);
      },
      async purgerAvant(avant) {
        const resultat = await requete(client, 'DELETE FROM rappels_envoyes WHERE cree_le < $1', [avant.toISOString()]);
        return resultat.rowCount ?? 0;
      },
      async supprimerDe(usagerId) {
        await requete(client, 'DELETE FROM rappels_envoyes WHERE usager_id = $1', [usagerId]);
      },
    },

    bilansRecuperation: {
      de: (athleteId, dateBilan) =>
        ligne(client, `SELECT ${COLONNES_BILAN} FROM bilans_recuperation WHERE athlete_id = $1 AND date_bilan = $2`, [
          athleteId,
          dateBilan,
        ]),
      deAthlete: (athleteId) =>
        lignes(client, `SELECT ${COLONNES_BILAN} FROM bilans_recuperation WHERE athlete_id = $1 ORDER BY date_bilan`, [
          athleteId,
        ]),
      async enregistrer(b) {
        await requete(
          client,
          `INSERT INTO bilans_recuperation (athlete_id, date_bilan, fatigue, sommeil_min, qualite_sommeil, note, saisi_le,
             affectation_id, consentement_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (athlete_id, date_bilan) DO UPDATE SET fatigue = EXCLUDED.fatigue, sommeil_min = EXCLUDED.sommeil_min,
             qualite_sommeil = EXCLUDED.qualite_sommeil, note = EXCLUDED.note, saisi_le = EXCLUDED.saisi_le,
             affectation_id = EXCLUDED.affectation_id, consentement_id = EXCLUDED.consentement_id`,
          [
            b.athleteId,
            b.dateBilan,
            b.fatigue,
            b.sommeilMin,
            b.qualiteSommeil,
            b.note,
            b.saisiLe,
            b.affectationId ?? null,
            b.consentementId ?? null,
          ],
        );
      },
      async supprimerDe(athleteId) {
        await requete(client, 'DELETE FROM bilans_recuperation WHERE athlete_id = $1', [athleteId]);
      },
    },

    social: depotSocialPostgres(client),

    ...depotsDecritsPostgres((texte, valeurs) => requete(client, texte, valeurs)),

    limitation: {
      async compter(cle, maximum, depuis, instant) {
        // Verrou propre à la clé, rendu à la fin de la transaction : quand une rafale arrive sur plusieurs instances,
        // elles comptent l'une après l'autre et le maximum n'est jamais dépassé. L'espace des verrous à deux entiers ne
        // croise pas celui du verrou des migrations (un seul entier).
        await requete(client, 'SELECT pg_advisory_xact_lock($1, hashtext($2))', [CLASSE_VERROU_LIMITATION, cle]);
        const compte = await ligne<{ n: number }>(
          client,
          'SELECT count(*)::int AS n FROM limitation_tentatives WHERE cle = $1 AND horodatage > $2',
          [cle, depuis.toISOString()],
        );
        if ((compte?.n ?? 0) >= maximum) return false;
        await requete(client, 'INSERT INTO limitation_tentatives (cle, horodatage) VALUES ($1, $2)', [
          cle,
          instant.toISOString(),
        ]);
        return true;
      },
      async purgerAvant(avant) {
        return (
          (await requete(client, 'DELETE FROM limitation_tentatives WHERE horodatage < $1', [avant.toISOString()]))
            .rowCount ?? 0
        );
      },
    },
  };
}

function aRejouer(erreur: unknown): boolean {
  return erreur instanceof pg.DatabaseError && erreur.code !== undefined && CODES_A_REJOUER.has(erreur.code);
}

/** Annule la transaction ; si l'annulation échoue, la connexion est détruite au lieu d'être rendue au pool. */
async function annuler(client: pg.PoolClient): Promise<boolean> {
  try {
    await client.query('ROLLBACK');
    return true;
  } catch {
    return false;
  }
}

/**
 * pg 8.23.1 / pg-pool 3.14.0 émettent précisément ces trois Error non codées lors d'une acquisition impossible.
 * La reconnaissance est limitée à pool.connect() : une erreur de même libellé lancée dans un geste, une requête
 * ou le contrôle de quarantaine reste une erreur ordinaire. Les erreurs natives codées restent intactes.
 */
const INDISPONIBILITES_ACQUISITION_PG = new Set([
  'Connection terminated unexpectedly',
  'Connection terminated due to connection timeout',
  'timeout exceeded when trying to connect',
]);

function estErreurNonCodee(erreur: unknown): erreur is Error {
  return erreur instanceof Error && erreur.constructor === Error && !('code' in erreur);
}

/** Le pool retire son écouteur « error » au prêt du client. pg rejette les requêtes ET émet l'événement lors
 * d'une perte de socket. Observer ce dernier dès le callback d'acquisition pour éviter un error non géré et
 * distinguer une vraie perte de connexion d'un libellé identique lancé par un geste métier. */
function clientEmprunte(client: pg.PoolClient) {
  let perte: Error | undefined;
  const recevoir = (erreur: Error) => {
    perte ??= erreur;
  };
  client.on('error', recevoir);
  return {
    client,
    perdue: () => perte !== undefined,
    verifierConnexion() {
      if (perte) throw perte;
    },
    erreur(erreur: unknown): unknown {
      // Le pilote transmet la même instance à la requête et à l'événement ; si une requête suivante rencontre
      // le client déjà mort, il renvoie précisément cette autre Error. Aucun filtrage par message hors de ce contexte.
      if (
        perte &&
        estErreurNonCodee(erreur) &&
        (erreur === perte || erreur.message === 'Client has encountered a connection error and is not queryable')
      ) {
        if (estErreurNonCodee(perte) && perte.message === 'Connection terminated unexpectedly') {
          return new ErreurConnexionPostgres(perte);
        }
        return perte;
      }
      return erreur;
    },
    rendre(saine: boolean) {
      // Le pool réinstalle son écouteur inactif synchroniquement lors de release.
      // Aucun await entre le retrait de notre écouteur et le retour au pool.
      client.removeListener('error', recevoir);
      client.release(!saine || perte !== undefined);
    },
  };
}

function acquerirClient(pool: pg.Pool): Promise<ReturnType<typeof clientEmprunte>> {
  return new Promise((resolve, reject) => {
    pool.connect((erreur, client) => {
      if (erreur) {
        reject(
          estErreurNonCodee(erreur) && INDISPONIBILITES_ACQUISITION_PG.has(erreur.message)
            ? new ErreurAcquisitionPostgres(erreur)
            : erreur,
        );
        return;
      }
      if (!client) {
        reject(new Error('Le pool n’a fourni aucun client.'));
        return;
      }
      resolve(clientEmprunte(client));
    });
  });
}

/** Stockage PostgreSQL sur un pool de connexions. */
export function creerStockagePostgres(pool: pg.Pool): Stockage {
  return construireStockagePostgres(pool, exigerBaseOuverte);
}

/** Usage de reprise uniquement : ne donne aucun accès à l'application, ni à une base ordinaire. */
export function creerStockagePostgresPourReprise(pool: pg.Pool, sha256?: string): Stockage {
  return construireStockagePostgres(pool, (client) => exigerRepriseIntegre(client, sha256));
}

function construireStockagePostgres(pool: pg.Pool, verifier: (client: pg.PoolClient) => Promise<void>): Stockage {
  return {
    type: 'postgres',
    async lire(action) {
      const emprunt = await acquerirClient(pool);
      const { client } = emprunt;
      let saine = true;
      try {
        emprunt.verifierConnexion();
        await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
        await exigerVerrouLectureReprise(client);
        await verifier(client);
        emprunt.verifierConnexion();
        const resultat = await action(depotsSurClient(client));
        emprunt.verifierConnexion();
        await client.query('COMMIT');
        return resultat;
      } catch (erreur) {
        saine = !emprunt.perdue() && (await annuler(client));
        throw emprunt.erreur(erreur);
      } finally {
        emprunt.rendre(saine);
      }
    },
    async transaction(action) {
      for (let essai = 1; ; essai++) {
        const emprunt = await acquerirClient(pool);
        const { client } = emprunt;
        let saine = true;
        try {
          emprunt.verifierConnexion();
          await client.query('BEGIN');
          await exigerVerrouLectureReprise(client);
          await verifier(client);
          emprunt.verifierConnexion();
          const resultat = await action(depotsSurClient(client));
          emprunt.verifierConnexion();
          await client.query('COMMIT');
          return resultat;
        } catch (erreur) {
          saine = !emprunt.perdue() && (await annuler(client)) && !emprunt.perdue();
          if (saine && essai < ESSAIS_TRANSACTION && aRejouer(erreur)) continue;
          throw emprunt.erreur(erreur);
        } finally {
          emprunt.rendre(saine);
        }
      }
    },
    fermer: () => pool.end(),
  };
}

/**
 * Pool de connexions de l'instance. La chaîne de connexion vient de l'environnement et n'est jamais journalisée.
 *
 * Une connexion inactive peut être coupée par le serveur (redémarrage, coupure réseau, administrateur) : le pool émet
 * alors « error ». Sans écouteur, Node arrêterait tout le processus ; l'erreur est journalisée, la connexion est
 * retirée du pool et la requête suivante en ouvre une nouvelle.
 */
export function creerPoolPostgres(
  url: string,
  options: { nomApplication?: string; journal?: Pick<Console, 'error'> } = {},
): pg.Pool {
  const pool = new pg.Pool({
    connectionString: url,
    application_name: options.nomApplication ?? 'runax',
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 10_000,
    idle_in_transaction_session_timeout: 30_000,
  });
  const journal = options.journal ?? console;
  pool.on('error', (erreur) => {
    journal.error(`[postgres] Connexion inactive perdue : ${erreur.message}`);
  });
  return pool;
}

function depotSocialPostgres(client: Client): Depots['social'] {
  return {
    clubs: () => lignes(client, `SELECT ${COLONNES_CLUB} FROM clubs ORDER BY ordre`),
    club: (id, options) => ligne(client, `SELECT ${COLONNES_CLUB} FROM clubs WHERE id = $1${verrou(options)}`, [id]),
    clubParSlug: (slug) => ligne(client, `SELECT ${COLONNES_CLUB} FROM clubs WHERE slug = $1`, [slug]),
    async effectifs() {
      const nombres = await lignes<{ clubId: string; nombre: number }>(
        client,
        'SELECT club_id AS "clubId", count(*)::int AS nombre FROM club_membres GROUP BY club_id',
      );
      return new Map(nombres.map(({ clubId, nombre }) => [clubId, nombre]));
    },
    async insererClub(club) {
      await requete(
        client,
        `INSERT INTO clubs (id, nom, description, createur_id, cree_le, masque, slug, acces, publication, fuseau)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          club.id,
          club.nom,
          club.description,
          club.createurId,
          club.creeLe,
          club.masque,
          club.slug,
          club.acces,
          club.publication,
          club.fuseau,
        ],
      );
    },
    async masquerClub(id, masque) {
      await requete(client, 'UPDATE clubs SET masque = $2 WHERE id = $1', [id, masque]);
    },
    membres: (clubId) =>
      lignes(client, `SELECT ${COLONNES_CLUB_MEMBRE} FROM club_membres WHERE club_id = $1 ORDER BY ordre`, [clubId]),
    membre: (clubId, usagerId) =>
      ligne(client, `SELECT ${COLONNES_CLUB_MEMBRE} FROM club_membres WHERE club_id = $1 AND usager_id = $2`, [
        clubId,
        usagerId,
      ]),
    async ajouterMembre(membre) {
      await requete(
        client,
        'INSERT INTO club_membres (club_id, usager_id, role, rejoint_le, avis) VALUES ($1, $2, $3, $4, $5)',
        [membre.clubId, membre.usagerId, membre.role, membre.rejointLe, membre.avis],
      );
    },
    async retirerMembre(clubId, usagerId) {
      await requete(client, 'DELETE FROM club_membres WHERE club_id = $1 AND usager_id = $2', [clubId, usagerId]);
    },
    async retirerParticipationsDuClub(clubId, usagerId) {
      await requete(
        client,
        `DELETE FROM challenge_participants
         WHERE usager_id = $2 AND challenge_id IN (SELECT id FROM challenges WHERE club_id = $1)`,
        [clubId, usagerId],
      );
      await requete(
        client,
        `DELETE FROM evenement_participants
         WHERE usager_id = $2 AND evenement_id IN (SELECT id FROM evenements_sportifs WHERE club_id = $1)`,
        [clubId, usagerId],
      );
    },
    clubsDuMembre: (usagerId) =>
      lignes(client, `SELECT ${COLONNES_CLUB_MEMBRE} FROM club_membres WHERE usager_id = $1 ORDER BY ordre`, [
        usagerId,
      ]),
    async confierClub(clubId, usagerId) {
      await requete(client, 'UPDATE clubs SET createur_id = $2 WHERE id = $1', [clubId, usagerId]);
      await requete(client, `UPDATE club_membres SET role = 'admin' WHERE club_id = $1 AND usager_id = $2`, [
        clubId,
        usagerId,
      ]);
    },
    async supprimerClub(clubId) {
      // Ses membres, ses challenges, ses sorties et leurs participants partent avec lui (ON DELETE CASCADE).
      await requete(client, 'DELETE FROM clubs WHERE id = $1', [clubId]);
    },
    async modifierClub(clubId, champs) {
      await requete(
        client,
        'UPDATE clubs SET nom = $2, description = $3, acces = $4, publication = $5, fuseau = $6 WHERE id = $1',
        [clubId, champs.nom, champs.description, champs.acces, champs.publication, champs.fuseau],
      );
    },
    async modifierMembre(clubId, usagerId, champs) {
      await requete(
        client,
        `UPDATE club_membres SET role = coalesce($3, role), avis = coalesce($4, avis)
         WHERE club_id = $1 AND usager_id = $2`,
        [clubId, usagerId, champs.role ?? null, champs.avis ?? null],
      );
    },
    async modifierChallenge(challengeId, champs) {
      await requete(client, 'UPDATE challenges SET titre = $2, description = $3, debut = $4, fin = $5 WHERE id = $1', [
        challengeId,
        champs.titre,
        champs.description,
        champs.debut,
        champs.fin,
      ]);
    },
    async supprimerChallenge(challengeId) {
      // Les participants partent avec lui (ON DELETE CASCADE).
      await requete(client, 'DELETE FROM challenges WHERE id = $1', [challengeId]);
    },
    async modifierEvenement(evenementId, champs) {
      const [morceaux, valeurs] = champsAMettreAJour(champs, {
        titre: 'titre',
        lieu: 'lieu',
        debutLe: 'debut_le',
        description: 'description',
        createurId: 'createur_id',
        heure: 'heure',
        fuseau: 'fuseau',
        annuleLe: 'annule_le',
        rappeleLe: 'rappele_le',
      } satisfies Record<keyof typeof champs, string>);
      if (valeurs.length === 0) return;
      await requete(client, `UPDATE evenements_sportifs SET ${morceaux} WHERE id = $1`, [evenementId, ...valeurs]);
    },
    async supprimerEvenement(evenementId) {
      // Les inscriptions partent avec lui (ON DELETE CASCADE).
      await requete(client, 'DELETE FROM evenements_sportifs WHERE id = $1', [evenementId]);
    },
    challenges: () => lignes(client, `SELECT ${COLONNES_CHALLENGE} FROM challenges ORDER BY ordre`),
    challenge: (id, options) =>
      ligne(client, `SELECT ${COLONNES_CHALLENGE} FROM challenges WHERE id = $1${verrou(options)}`, [id]),
    async insererChallenge(challenge) {
      await requete(
        client,
        `INSERT INTO challenges (id, club_id, titre, description, debut, fin, createur_id, cree_le, masque)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          challenge.id,
          challenge.clubId,
          challenge.titre,
          challenge.description,
          challenge.debut,
          challenge.fin,
          challenge.createurId,
          challenge.creeLe,
          challenge.masque,
        ],
      );
    },
    async masquerChallenge(id, masque) {
      await requete(client, 'UPDATE challenges SET masque = $2 WHERE id = $1', [id, masque]);
    },
    participantsChallenge: (challengeId) =>
      lignes(
        client,
        `SELECT ${COLONNES_CHALLENGE_PARTICIPANT} FROM challenge_participants WHERE challenge_id = $1 ORDER BY ordre`,
        [challengeId],
      ),
    participationsChallengesDe: (usagerId) =>
      lignes(
        client,
        `SELECT ${COLONNES_CHALLENGE_PARTICIPANT} FROM challenge_participants WHERE usager_id = $1 ORDER BY ordre`,
        [usagerId],
      ),
    async ajouterParticipantChallenge(participant) {
      await requete(
        client,
        'INSERT INTO challenge_participants (challenge_id, usager_id, rejoint_le) VALUES ($1, $2, $3)',
        [participant.challengeId, participant.usagerId, participant.rejointLe],
      );
    },
    async retirerParticipantChallenge(challengeId, usagerId) {
      await requete(client, 'DELETE FROM challenge_participants WHERE challenge_id = $1 AND usager_id = $2', [
        challengeId,
        usagerId,
      ]);
    },
    evenements: () => lignes(client, `SELECT ${COLONNES_EVENEMENT_SPORTIF} FROM evenements_sportifs ORDER BY ordre`),
    evenement: (id, options) =>
      ligne(client, `SELECT ${COLONNES_EVENEMENT_SPORTIF} FROM evenements_sportifs WHERE id = $1${verrou(options)}`, [
        id,
      ]),
    evenementsDuClub: (clubId) =>
      lignes(
        client,
        `SELECT ${COLONNES_EVENEMENT_SPORTIF} FROM evenements_sportifs WHERE club_id = $1 ORDER BY ordre`,
        [clubId],
      ),
    sortiesARappeler: (du, au) =>
      lignes(
        client,
        `SELECT ${COLONNES_EVENEMENT_SPORTIF} FROM evenements_sportifs
         WHERE club_id IS NOT NULL AND debut_le BETWEEN $1 AND $2
           AND rappele_le IS NULL AND annule_le IS NULL AND NOT masque
         ORDER BY ordre`,
        [du, au],
      ),
    async insererEvenement(evenement) {
      await requete(
        client,
        `INSERT INTO evenements_sportifs (id, titre, lieu, debut_le, description, createur_id, cree_le, masque, club_id,
           heure, fuseau, annule_le, rappele_le)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          evenement.id,
          evenement.titre,
          evenement.lieu,
          evenement.debutLe,
          evenement.description,
          evenement.createurId,
          evenement.creeLe,
          evenement.masque,
          evenement.clubId,
          evenement.heure,
          evenement.fuseau,
          evenement.annuleLe,
          evenement.rappeleLe,
        ],
      );
    },
    async masquerEvenement(id, masque) {
      await requete(client, 'UPDATE evenements_sportifs SET masque = $2 WHERE id = $1', [id, masque]);
    },
    participantsEvenement: (evenementId) =>
      lignes(
        client,
        `SELECT ${COLONNES_EVENEMENT_PARTICIPANT} FROM evenement_participants WHERE evenement_id = $1 ORDER BY ordre`,
        [evenementId],
      ),
    participationsEvenementsDe: (usagerId) =>
      lignes(
        client,
        `SELECT ${COLONNES_EVENEMENT_PARTICIPANT} FROM evenement_participants WHERE usager_id = $1 ORDER BY ordre`,
        [usagerId],
      ),
    async ajouterParticipantEvenement(participant) {
      await requete(
        client,
        'INSERT INTO evenement_participants (evenement_id, usager_id, rejoint_le, reponse) VALUES ($1, $2, $3, $4)',
        [participant.evenementId, participant.usagerId, participant.rejointLe, participant.reponse],
      );
    },
    async modifierReponse(evenementId, usagerId, reponse) {
      const resultat = await requete(
        client,
        'UPDATE evenement_participants SET reponse = $3 WHERE evenement_id = $1 AND usager_id = $2',
        [evenementId, usagerId, reponse],
      );
      return (resultat.rowCount ?? 0) > 0;
    },
    async purgerReponsesAvant(jour) {
      const resultat = await requete(
        client,
        `DELETE FROM evenement_participants WHERE evenement_id IN (
           SELECT id FROM evenements_sportifs WHERE club_id IS NOT NULL AND debut_le < $1
         )`,
        [jour],
      );
      return resultat.rowCount ?? 0;
    },
    async retirerParticipantEvenement(evenementId, usagerId) {
      await requete(client, 'DELETE FROM evenement_participants WHERE evenement_id = $1 AND usager_id = $2', [
        evenementId,
        usagerId,
      ]);
    },
    async supprimerDe(usagerId) {
      await requete(client, 'DELETE FROM clubs WHERE createur_id = $1', [usagerId]);
      await requete(client, 'DELETE FROM club_membres WHERE usager_id = $1', [usagerId]);
      await requete(client, 'DELETE FROM challenges WHERE createur_id = $1', [usagerId]);
      await requete(client, 'DELETE FROM challenge_participants WHERE usager_id = $1', [usagerId]);
      await requete(client, 'DELETE FROM evenements_sportifs WHERE createur_id = $1', [usagerId]);
      await requete(client, 'DELETE FROM evenement_participants WHERE usager_id = $1', [usagerId]);
    },
  };
}
