/**
 * Données fictives pour répéter la migration (A2.5) et pour les tests : aucune personne réelle, aucune donnée réelle.
 *
 * - Chaque compte est identifiable comme fictif : pseudo en « test- », courriel en @example.test (domaine réservé aux
 *   tests, RFC 6761), mot de passe inutilisable (aucun hachage scrypt valide).
 * - Chaque texte libre dit qu'il est fictif. Aucun témoignage, aucune performance ni aucun titre n'est attribué à
 *   une personne réelle.
 * - Le générateur est déterministe : la même graine donne exactement les mêmes données, donc la même empreinte.
 * - Les données respectent les règles de l'application (longueurs, statuts, une seule affectation ouverte par
 *   athlète, sorties Strava jamais partagées) et couvrent les cas limites du stockage : accents, émojis, retours
 *   chariot, texte long, valeurs vides, nombres décimaux, horodatages égaux, tous les statuts.
 * - Conformité (C1) : pays et âge minimal déclarés, consentements actifs et retirés ; la fréquence cardiaque n'est
 *   présente que sur des sorties importées de comptes qui ont un accord « sante » actif.
 * - Modération (C2) : une décision motivée par contenu masqué, chaque état de contestation, une décision levée après
 *   une contestation acceptée et une décision dont la sortie a été supprimée depuis.
 * - Avis d'incident (migration 0006) : un avis envoyé à des comptes choisis, avec ses messages dans la file et sa
 *   trace au journal ; une version préparée pour des comptes choisis, dont un compte supprimé depuis ; une version
 *   préparée pour tous les comptes. Leur texte dit qu'il est fictif.
 * - Challenges collectifs (migration 0021) : un challenge publié, dont la première semaine est close, et un brouillon.
 *   Registre, compteur et liste figée sortent du calcul de l'application : ils se tiennent entre eux. Avis de chaque
 *   nature (migration 0025), lus et non lus.
 * - Clubs (migration 0023) : un club privé avec un animateur, une sortie et ses trois réponses, une invitation entamée,
 *   une personne retirée, une publication masquée, des avis lus et non lus.
 * - Partenaires (migration 0024) : une marque à l'accord signé, une autre à l'étude, leurs lots et un code, deux demandes
 *   reçues, un tirage simulé et ses deux suites.
 * - Stages (migration 0031) : un stage publié et relu, avec son programme et deux demandes d'intérêt ; un brouillon à peine
 *   commencé ; un stage annulé ; un stage archivé.
 */
import { createHash } from 'node:crypto';
import type { ActionAudit, EvenementAudit, RoleActeur, TypeCibleAudit } from '@/lib/domain/audit';
import type { ContenuAvis } from '@/lib/domain/avis-incident';
import { REGLES_PAR_DEFAUT, semainesDeCampagne, type ReglesCampagne } from '@/lib/domain/campagnes';
import { MOTIFS_SIGNALEMENT } from '@/lib/domain/communaute';
import { REGLES_CONCOURS_PAR_DEFAUT } from '@/lib/domain/concours';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { evaluerSorties, statutsDesSemaines } from '@/lib/domain/contributions';
import { REGLES_COMMUNAUTE } from '@/lib/domain/moderation';
import { cleAvis, REGLAGES_PAR_DEFAUT, type TypeAvisChallenge, type TypeAvisClub } from '@/lib/domain/avis';
import { ACCORD_DEMANDE } from '@/lib/domain/partenaires';
import { ACCORD_INTERET } from '@/lib/domain/stages';
import { normaliserPseudo, POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { genererPlan, type Discipline, type Jour, type Niveau } from '@/lib/domain/plan';
import { intervals } from '@/lib/domain/entrainement-fusion';
import { titreDuPlan } from '@/lib/domain/plans-enregistres';
import { lundiDe } from '@/lib/domain/performance';
import { TERRAINS_SORTIE, TYPES_SORTIE } from '@/lib/domain/sorties';
import { composerRapport } from '@/lib/performance-lab/rapports';
import { POINTS_PROFIL } from '@/lib/performance-lab/strategie';
import type {
  AffectationStockee,
  AvisIncidentStocke,
  BlocageStocke,
  CoachStocke,
  CommentaireStocke,
  ConsentementStocke,
  CourrielStocke,
  AbonnementStocke,
  DecisionStockee,
  Donnees,
  EvenementPaiementStocke,
  MessageCoachStocke,
  AlerteSuiviStockee,
  PreferenceRappelStockee,
  RappelEnvoyeStocke,
  BilanRecuperationStocke,
  SyntheseHebdoStockee,
  ProfilCoureurStocke,
  JetonStocke,
  PlanStocke,
  ProgrammeStocke,
  SessionStockee,
  SignalementStocke,
  SortieStockee,
  UsagerStocke,
} from '@/lib/serveur/modele';
import { rattacherAuxSuivis } from '@/lib/serveur/rattachement';
import type {
  AvisStocke,
  CampagneStockee,
  CollectionsDecrites,
  InscriptionCampagneStockee,
} from '@/lib/serveur/modele-decrit';

/** Valeur de mot de passe qui ne correspond à aucun hachage : aucune connexion n'est possible avec ces comptes. */
export const MOT_DE_PASSE_INUTILISABLE = 'fictif$aucun-mot-de-passe-utilisable';

const DEBUT = Date.parse('2026-01-05T08:00:00.000Z');
const MINUTE = 60_000;
const JOUR = 24 * 60 * MINUTE;

/** Textes libres : chacun se déclare fictif et couvre un cas limite du stockage. */
export const TEXTES_FICTIFS = [
  'Texte fictif : accents éèêëàâîïôöùûüç, ligatures œ Œ æ.',
  'Texte fictif avec émojis 🏃‍♀️🏃🏽‍♂️ 🇨🇦 ❤️‍🔥.',
  'Texte fictif sur trois lignes\r\ndeuxième ligne (CRLF)\r\ntroisième ligne.',
  'Texte fictif\nsur plusieurs lignes\n\navec une ligne vide.',
  'Texte fictif : tabulation\tet espaces insécables : 10 km — 42,195 km.',
  'Texte fictif : guillemets « français » "droits" \'simples\' et barre oblique inverse \\.',
  "Texte fictif qui ressemble à du SQL : '; DROP TABLE usagers; --",
  'Texte fictif qui ressemble à du HTML : <script>alert(1)</script> &amp;',
  'Texte fictif multilingue : 日本語 · العربية · עברית · Ελληνικά.',
  'Texte fictif à caractères combinés : é à (forme décomposée).',
  'Texte fictif hors du plan de base : 𝔘𝔫𝔦𝔠𝔬𝔡𝔢 𝟙𝟚𝟛.',
  '',
] as const;

/** Pays déclarés à l'inscription, avec l'âge minimal appliqué ; null : compte antérieur à ce choix (14 ans). */
const PAYS_FICTIFS = [
  { pays: null, ageMinimum: 14 },
  { pays: 'CA-QC', ageMinimum: 14 },
  { pays: 'FR', ageMinimum: 15 },
  { pays: 'US', ageMinimum: 13 },
  { pays: 'AUTRE', ageMinimum: 16 },
] as const;

/** Comptes (par rang) qui ont un accord « sante » actif : seules leurs sorties importées portent une fréquence. */
const RANGS_ACCORD_SANTE = new Set([3, 5]);

/** Sorties (par rang) enregistrée en direct, et reçue d'un connecteur d'essai. */
const ORIGINES_PARTICULIERES: Readonly<Record<number, SortieStockee['origine']>> = { 13: 'direct', 19: 'connecteur' };

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function aleatoire(graine: number): () => number {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Les quatre notifications d'un challenge : son départ, une semaine validée, un nouveau règlement, un rappel. */
function avisDeChallengeFictifs(
  usagerId: string,
  { campagnes, campagnePeriodes }: Pick<Required<CollectionsDecrites>, 'campagnes' | 'campagnePeriodes'>,
): AvisStocke[] {
  const [challenge] = campagnes;
  const [semaine] = campagnePeriodes;
  if (!challenge || !semaine) throw new Error('Il manque un challenge fictif, ou sa première semaine.');
  const types: readonly TypeAvisChallenge[] = [
    'challenge-depart',
    'challenge-semaine',
    'challenge-reglement',
    'challenge-rappel',
  ];
  return types.map((type, i) => {
    const periodeId = type === 'challenge-semaine' || type === 'challenge-rappel' ? semaine.id : null;
    const sujet = { type, campagneId: challenge.id, periodeId };
    const luLe = i === 0 ? '2026-02-03T09:00:00.000Z' : null;
    const creeLe = '2026-02-02T09:00:00.000Z';
    const id = `avis-de-challenge-fictif-${i + 1}`;
    return { id, usagerId, ...sujet, clubId: null, evenementId: null, cle: cleAvis(sujet), creeLe, luLe };
  });
}

/** Ce qui se passe dans le club fictif : invitation, retrait, publications, avis et réglages. */
function vieDeClubFictive(
  clubId: string,
  sortieId: string,
  [createur, animateur, membre, retire]: readonly [string, string, string, string],
): Pick<
  Required<CollectionsDecrites>,
  'clubInvitations' | 'clubExclusions' | 'clubPublications' | 'avis' | 'preferencesAvis'
> {
  const [debut, milieu, fin] = ['2026-01-08T09:00:00.000Z', '2026-01-10T09:00:00.000Z', '2026-01-15T09:00:00.000Z'];
  const avis = (id: string, usagerId: string, type: TypeAvisClub, luLe: string | null) => {
    const sujet = { type, clubId, evenementId: type.startsWith('sortie-') ? sortieId : null };
    return { id, usagerId, ...sujet, campagneId: null, periodeId: null, cle: cleAvis(sujet), creeLe: milieu, luLe };
  };
  const publication = { clubId, creeLe: milieu, masque: false };
  return {
    clubInvitations: [
      {
        id: 'invitation-fictive-1',
        clubId,
        creeParId: animateur,
        empreinte: createHash('sha256').update('invitation-fictive-1').digest('hex'),
        creeLe: debut,
        expireLe: fin,
        places: 5,
        utilisees: 1,
      },
    ],
    clubExclusions: [{ clubId, usagerId: retire, excluLe: milieu }],
    clubPublications: [
      {
        ...publication,
        id: 'publication-fictive-1',
        auteurId: animateur,
        texte: 'Publication fictive.\nSur deux lignes.',
      },
      {
        ...publication,
        id: 'publication-fictive-2',
        auteurId: membre,
        texte: 'Publication fictive masquée.',
        masque: true,
      },
    ],
    avis: [
      avis('avis-fictif-1', membre, 'sortie-nouvelle', fin),
      avis('avis-fictif-2', membre, 'sortie-modifiee', null),
      avis('avis-fictif-3', createur, 'publication', null),
      avis('avis-fictif-4', retire, 'club-retrait', null),
    ],
    preferencesAvis: [
      {
        ...REGLAGES_PAR_DEFAUT,
        usagerId: membre,
        rappels: false,
        publications: false,
        rappelsChallenge: true,
        courriel: true,
        modifieLe: milieu,
      },
    ],
  };
}

/** Marque fictive au dossier complet, accord signé, et marque encore à l'étude ; un essai de tirage et ses suites. */
function partenairesFictifs(
  campagneId: string,
  equipe: string,
  [partenaire, gagnante, suivante]: readonly [string, string, string],
): Pick<
  Required<CollectionsDecrites>,
  | 'marques'
  | 'marqueAcces'
  | 'partenariats'
  | 'lots'
  | 'avantages'
  | 'codesRemis'
  | 'demandesPartenariat'
  | 'concours'
  | 'concoursValidations'
  | 'tirages'
  | 'gagnants'
> {
  const [debut, milieu, fin] = ['2026-01-20T09:00:00.000Z', '2026-01-24T09:00:00.000Z', '2026-02-13T09:00:00.000Z'];
  const suivi = { creeLe: debut, modifieLe: milieu };
  const empreinte = (texte: string) => createHash('sha256').update(texte).digest('hex');
  const confirme = { confirmeLe: milieu, confirmePar: 'marque' as const };
  const lot = { partenariatId: 'partenariat-fictif-1', detailsFr: '', detailsEn: '', ...suivi };
  const regles = { ...REGLES_CONCOURS_PAR_DEFAUT, territoires: ['CA-QC', 'FR'] };
  return {
    marques: [
      {
        id: 'marque-fictive-1',
        nom: 'Marque fictive (test)',
        site: 'https://marque.example.test/',
        presentationFr: 'Marque fictive pour les tests.',
        presentationEn: 'Fictional brand for tests.',
        statut: 'active',
        demonstration: true,
        accordLe: '2026-01-19',
        accordReference: 'Accord fictif, dossier 1',
        termineeLe: null,
        ...suivi,
      },
      {
        id: 'marque-fictive-2',
        nom: 'Marque fictive à l’étude (test)',
        site: null,
        presentationFr: '',
        presentationEn: '',
        statut: 'prospect',
        demonstration: false,
        accordLe: null,
        accordReference: null,
        termineeLe: null,
        ...suivi,
      },
    ],
    marqueAcces: [{ marqueId: 'marque-fictive-1', usagerId: partenaire, ouvertLe: milieu, ouvertParId: equipe }],
    partenariats: [
      {
        id: 'partenariat-fictif-1',
        marqueId: 'marque-fictive-1',
        campagneId,
        statut: 'approuve',
        texteFr: 'Partenariat fictif pour les tests.',
        texteEn: 'Fictional partnership for tests.',
        brief: 'Accord fictif.\nSur deux lignes.',
        approuveLe: milieu,
        ...suivi,
      },
    ],
    lots: [
      {
        ...lot,
        id: 'lot-fictif-1',
        semaine: 1,
        titreFr: 'Lot fictif de la semaine',
        titreEn: 'Fictional weekly prize',
        quantite: 1,
        valeurCents: 4999,
        ...confirme,
      },
      {
        ...lot,
        id: 'lot-fictif-2',
        semaine: 0,
        titreFr: 'Lot fictif final',
        titreEn: 'Fictional final prize',
        quantite: 2,
        valeurCents: null,
        confirmeLe: null,
        confirmePar: null,
      },
    ],
    avantages: [
      {
        id: 'avantage-fictif-1',
        partenariatId: 'partenariat-fictif-1',
        titreFr: 'Avantage fictif',
        titreEn: 'Fictional offer',
        conditionsFr: 'Conditions fictives.',
        conditionsEn: 'Fictional terms.',
        code: 'FICTIF-10',
        acces: 'inscrits',
        debut: '2026-02-02',
        fin: '2026-03-31',
        ...confirme,
        utilisations: 0,
        utilisationsLe: fin,
        ...suivi,
      },
    ],
    codesRemis: [{ avantageId: 'avantage-fictif-1', usagerId: gagnante, remisLe: fin }],
    demandesPartenariat: [
      {
        id: 'demande-fictive-1',
        entreprise: 'Entreprise fictive (test)',
        nom: 'Personne fictive',
        courriel: 'partenaire@example.test',
        message: 'Demande fictive.\nSur deux lignes.',
        langue: 'fr',
        accordVersion: ACCORD_DEMANDE.version,
        statut: 'nouvelle',
        recueLe: milieu,
        traiteeLe: null,
      },
      {
        id: 'demande-fictive-2',
        entreprise: 'Fictional company (test)',
        nom: 'Fictional person',
        courriel: 'partner@example.test',
        message: 'Fictional request.',
        langue: 'en',
        accordVersion: ACCORD_DEMANDE.version,
        statut: 'traitee',
        recueLe: debut,
        traiteeLe: milieu,
      },
    ],
    concours: [{ campagneId, regles, ouvertLe: null, modifieLe: milieu }],
    concoursValidations: [
      {
        campagneId,
        type: 'reglement',
        reference: 'Règlement fictif, version 1',
        valideeLe: milieu,
        noteeParId: equipe,
      },
    ],
    tirages: [
      {
        id: 'tirage-fictif-1',
        campagneId,
        semaine: 1,
        nature: 'simulation',
        graine: empreinte('graine fictive'),
        candidats: 2,
        empreinte: empreinte('liste fictive'),
        regles,
        faitLe: fin,
        faitParId: equipe,
      },
    ],
    gagnants: [
      {
        tirageId: 'tirage-fictif-1',
        rang: 1,
        usagerId: gagnante,
        lotId: 'lot-fictif-1',
        statut: 'verifie',
        raison: null,
        repondreAvant: '2026-02-27',
        modifieLe: fin,
      },
      {
        tirageId: 'tirage-fictif-1',
        rang: 2,
        usagerId: suivante,
        lotId: 'lot-fictif-1',
        statut: 'ecarte',
        raison: 'non-admissible',
        repondreAvant: null,
        modifieLe: fin,
      },
    ],
  };
}

/** Connexion active, connexion retirée, un message de chaque état et deux activités écartées. */
function connecteursFictifs(
  actif: string,
  parti: string,
): Pick<Required<CollectionsDecrites>, 'connexions' | 'receptions' | 'sortiesEcartees'> {
  const [debut, milieu, fin] = ['2026-02-10T09:00:00.000Z', '2026-02-20T09:00:00.000Z', '2026-03-01T09:00:00.000Z'];
  const connexion = { fournisseur: 'essai', ouverteLe: debut, dernierMessageLe: milieu } as const;
  const message = { fournisseur: 'essai', geste: 'activite', emisLe: milieu, recueLe: milieu } as const;
  const activite = {
    id: 'activite-fictive-3',
    nom: 'Activité fictive',
    sport: 'running',
    debut: milieu,
    fuseau: 'America/Montreal',
    dureeS: 1800,
    distanceM: 5000,
    deniveleM: null,
  };
  return {
    connexions: [
      {
        ...connexion,
        usagerId: actif,
        compteExterne: 'compte-fictif-1',
        statut: 'active',
        retireeLe: null,
        retireePar: null,
      },
      {
        ...connexion,
        usagerId: parti,
        compteExterne: 'compte-fictif-2',
        statut: 'retiree',
        retireeLe: fin,
        retireePar: 'source',
      },
    ],
    receptions: [
      {
        ...message,
        id: 'reception-fictive-1',
        evenementId: 'evenement-fictif-1',
        usagerId: actif,
        contenu: activite,
        statut: 'attente',
        raison: 'erreur',
        essais: 1,
        prochainEssaiLe: fin,
        traiteeLe: null,
      },
      {
        ...message,
        id: 'reception-fictive-2',
        evenementId: 'evenement-fictif-2',
        usagerId: actif,
        contenu: null,
        statut: 'appliquee',
        raison: null,
        essais: 1,
        prochainEssaiLe: null,
        traiteeLe: milieu,
      },
      {
        ...message,
        id: 'reception-fictive-3',
        evenementId: 'evenement-fictif-3',
        usagerId: null,
        contenu: null,
        statut: 'ignoree',
        raison: 'compte-inconnu',
        essais: 0,
        prochainEssaiLe: null,
        traiteeLe: milieu,
      },
    ],
    sortiesEcartees: [
      { usagerId: actif, fournisseur: 'essai', identifiant: 'activite-fictive-1', par: 'personne', ecarteeLe: milieu },
      { usagerId: actif, fournisseur: 'essai', identifiant: 'activite-fictive-2', par: 'source', ecarteeLe: milieu },
    ],
  };
}

function campagnesFictives(
  sorties: readonly SortieStockee[],
  equipeId: string,
  inscrits: readonly string[],
  parti: string,
): Pick<Required<CollectionsDecrites>, Extract<keyof CollectionsDecrites, `campagne${string}`>> {
  const calculeLe = '2026-03-02T09:00:00.000Z';
  const publiee: CampagneStockee = {
    id: 'campagne-fictive-1',
    slug: 'challenge-fictif',
    statut: 'publiee',
    demonstration: true,
    titreFr: 'Challenge collectif fictif',
    titreEn: 'Fictional collective challenge',
    accrocheFr: 'Accroche fictive : accents éèà et « guillemets ».',
    accrocheEn: 'Fictional tagline.',
    descriptionFr: 'Description fictive.\n\nSecond paragraphe.',
    descriptionEn: 'Fictional description.',
    debut: '2026-02-02',
    fin: '2026-03-01',
    fuseau: 'America/Montreal',
    objectifM: 2_000_000,
    creeParId: equipeId,
    creeLe: '2026-01-20T15:00:00.000Z',
    modifieLe: '2026-01-26T15:00:00.000Z',
    publieeLe: '2026-01-26T15:00:00.000Z',
    archiveeLe: null,
    departAnnonceLe: '2026-02-02T05:05:00.000Z',
  };
  const brouillon: CampagneStockee = {
    ...publiee,
    id: 'campagne-fictive-2',
    slug: 'brouillon-fictif',
    statut: 'brouillon',
    demonstration: false,
    titreFr: 'Brouillon fictif',
    titreEn: '',
    accrocheEn: '',
    descriptionEn: '',
    fuseau: 'Europe/Paris',
    objectifM: null,
    creeParId: null,
    publieeLe: null,
    departAnnonceLe: null,
  };
  const { id: campagneId, debut, fin, fuseau } = publiee;
  const versions: { version: number; effetLe: string; regles: ReglesCampagne }[] = [
    { version: 1, effetLe: debut, regles: REGLES_PAR_DEFAUT },
    { version: 2, effetLe: '2026-02-16', regles: { ...REGLES_PAR_DEFAUT, distanceMinM: 2000 } },
  ];
  const [premiereVersion, secondeVersion] = versions.map(({ version, effetLe, regles }) => ({
    campagneId,
    version,
    effetLe,
    contenu: { ...regles },
  }));
  if (!premiereVersion || !secondeVersion) throw new Error('Le règlement fictif n’a pas ses deux versions.');
  const campagneRegles = [
    { ...premiereVersion, resumeFr: '', resumeEn: '' },
    {
      ...secondeVersion,
      resumeFr: 'Changement fictif : la distance minimale passe à 2 km.',
      resumeEn: 'Fictional change: the minimum distance becomes 2 km.',
    },
    {
      campagneId: brouillon.id,
      version: 1,
      effetLe: brouillon.debut,
      contenu: { ...REGLES_PAR_DEFAUT, sports: ['course', 'marche'], terrains: ['sentier'], plafondJourM: 30_000 },
      resumeFr: '',
      resumeEn: '',
    },
  ].map((version) => ({ ...version, creeLe: publiee.creeLe }));

  const campagneInscriptions = [...inscrits, parti].map((usagerId, rang): InscriptionCampagneStockee => ({
    campagneId,
    usagerId,
    inscritLe: `2026-01-27T1${rang}:00:00.000Z`,
    statut: usagerId === parti ? 'quittee' : 'active',
    quitteeLe: usagerId === parti ? '2026-02-10T15:00:00.000Z' : null,
    versionRegles: 1,
    langue: rang % 2 === 0 ? 'fr' : 'en',
  }));
  const semaines = semainesDeCampagne(debut, fin).map((semaine) => ({
    id: `semaine-fictive-${semaine.numero}`,
    campagneId,
    ...semaine,
  }));
  const campagneContributions = campagneInscriptions
    .filter((inscription) => inscription.statut === 'active')
    .flatMap(({ usagerId, inscritLe }) =>
      evaluerSorties(
        sorties
          .filter((sortie) => sortie.auteurId === usagerId)
          .map((sortie) => ({ ...sortie, empreinteFichier: sortie.empreinteFichier ?? null })),
        {
          periode: { debut, fin, fuseau },
          semaines: semaines.map((semaine) => ({ ...semaine, close: false })),
          versions,
          inscritLe,
        },
      ).map((evaluation) => ({ campagneId, usagerId, ...evaluation, revision: 1, calculeeLe: calculeLe })),
    );

  const [premiere] = semaines;
  if (!premiere) throw new Error('Le challenge fictif n’a pas de semaine.');
  const campagneAdmissibilites = campagneInscriptions
    .filter((inscription) => inscription.statut === 'active')
    .map(({ usagerId }) => {
      const siennes = campagneContributions.filter((ligne) => ligne.usagerId === usagerId);
      const [statut] = statutsDesSemaines(siennes, [premiere]);
      return {
        periodeId: premiere.id,
        usagerId,
        admissible: statut?.admissible ?? false,
        raison: statut?.raison ?? null,
        versionRegles: 1,
        figeeLe: '2026-02-12T09:00:00.000Z',
      };
    });
  const comptees = campagneContributions.filter((ligne) => ligne.statut === 'comptee');
  const total = (lignes: typeof comptees) => lignes.reduce((metres, ligne) => metres + ligne.metres, 0);
  return {
    campagnes: [publiee, brouillon],
    campagneRegles,
    campagnePeriodes: semaines.map((semaine) => {
      const siennes = comptees.filter((ligne) => ligne.periodeId === semaine.id);
      const close = semaine === premiere;
      return {
        ...semaine,
        etat: close ? ('close' as const) : ('ouverte' as const),
        closeLe: close ? '2026-02-12T09:00:00.000Z' : null,
        rappeleeLe: close ? '2026-02-07T14:05:00.000Z' : null,
        metres: close ? total(siennes) : null,
        activites: close ? siennes.length : null,
        participants: close ? new Set(siennes.map((ligne) => ligne.usagerId)).size : null,
        admissibles: close ? campagneAdmissibilites.filter((ligne) => ligne.admissible).length : null,
      };
    }),
    campagneInscriptions,
    campagneContributions,
    campagneCompteurs: [
      {
        campagneId,
        metres: total(comptees),
        activites: comptees.length,
        participants: inscrits.length,
        calculeLe,
      },
    ],
    campagneAdmissibilites,
  };
}

/**
 * Données fictives complètes. `graine` change les choix (auteurs, bravos, textes) sans changer les marques
 * de test ni le respect des règles.
 */
export function genererDonneesFictives(graine = 1): Donnees {
  const hasard = aleatoire(graine);
  const entier = (max: number) => Math.floor(hasard() * max);
  const choisir = <T>(liste: readonly T[]): T => liste[entier(liste.length)] as T;
  const identifiant = () => {
    const hex = Array.from({ length: 32 }, () => entier(16).toString(16)).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  };
  const instant = (decalage: number) => new Date(DEBUT + decalage).toISOString();
  const texte = (max: number) => choisir(TEXTES_FICTIFS).slice(0, max);

  const usagers: UsagerStocke[] = Array.from({ length: 12 }, (_, i) => {
    const numero = String(i + 1).padStart(2, '0');
    // Quelques pseudos en majuscules : le pseudo normalisé diffère alors du pseudo affiché.
    const pseudo = i % 4 === 3 ? `test-Coureur-${numero}` : `test-coureur-${numero}`;
    const creeLe = instant(i * JOUR + i * 7 * MINUTE);
    return {
      id: identifiant(),
      pseudo,
      pseudoNormalise: normaliserPseudo(pseudo),
      prenom: '',
      courriel: `${pseudo.toLowerCase()}@example.test`,
      motDePasse: MOT_DE_PASSE_INUTILISABLE,
      profilPublic: i % 2 === 0,
      biographie: i % 3 === 0 ? '' : texte(300),
      creeLe,
      politiqueVersion: POLITIQUE_VERSION,
      consentementLe: creeLe,
      // Une adresse sur trois reste à confirmer ; un compte sur quatre reçoit ses courriels en anglais.
      courrielVerifieLe: i % 3 === 2 ? null : instant(i * JOUR + i * 7 * MINUTE + 5 * MINUTE),
      langue: i % 4 === 1 ? 'en' : 'fr',
      ...(PAYS_FICTIFS[i % PAYS_FICTIFS.length] as (typeof PAYS_FICTIFS)[number]),
      // Un compte a un changement d'adresse en cours : lien envoyé à la nouvelle adresse, pas encore ouvert.
      courrielEnAttente: i === 7 ? `${pseudo.toLowerCase()}-nouvelle@example.test` : null,
      courrielEnAttenteLe: i === 7 ? instant(96 * JOUR + 7 * MINUTE) : null,
      secondFacteurSecret: null,
      secondFacteurCodes: null,
      secondFacteurActiveLe: null,
      secondFacteurDernierPas: null,
    };
  });
  const u = (i: number) => (usagers[i] as UsagerStocke).id;

  const sessions: SessionStockee[] = Array.from({ length: 8 }, (_, i) => {
    const creeLe = DEBUT + (20 + i) * JOUR;
    return {
      empreinte: createHash('sha256').update(`jeton-fictif-${graine}-${i}`).digest('hex'),
      usagerId: u(3 + (i % 9)),
      creeLe: new Date(creeLe).toISOString(),
      // Une session sur trois est déjà expirée.
      expireLe: new Date(creeLe + (i % 3 === 0 ? -JOUR : 30 * JOUR)).toISOString(),
    };
  });

  const distances = [10_234.5, 42_195, 0.1 + 0.2, 5_000, 21_097.5, 300_000, 1, 15_000.25];
  const durees = [3_600, 5_400.25, 1, 72 * 3_600, 1_234.5, 2_700];
  const sorties: SortieStockee[] = Array.from({ length: 30 }, (_, i) => {
    const auteur = 3 + entier(9);
    const origine = (ORIGINES_PARTICULIERES[i] ??
      (['saisie', 'fichier', 'strava'] as const)[i % 3]) as SortieStockee['origine'];
    // Une sortie importée de Strava n'est jamais partagée avec les membres (docs/conformite.md).
    const partagee = origine !== 'strava' && i % 5 !== 4;
    const creeLe = DEBUT + (30 + i) * JOUR + entier(600) * MINUTE;
    const autres = usagers.map((x) => x.id).filter((id) => id !== u(auteur));
    const bravos = partagee ? autres.filter(() => hasard() < 0.3) : [];
    const commentaires: CommentaireStocke[] = partagee
      ? Array.from({ length: entier(4) }, (_, rang) => ({
          id: identifiant(),
          auteurId: choisir(autres),
          texte: texte(500) || 'Commentaire fictif.',
          creeLe: new Date(creeLe + (rang + 1) * 30 * MINUTE).toISOString(),
          masque: i === 6 && rang === 0,
          // Une reprise passée l'a suspendu ; son auteur ne l'a ni remis ni effacé.
          suspenduLe: i === 27 && rang === 0 ? new Date(creeLe + 10 * JOUR).toISOString() : null,
        }))
      : [];
    const date = i === 0 ? '2024-02-29' : new Date(creeLe).toISOString().slice(0, 10);
    // Un fichier sur deux dit son heure de départ ; un connecteur nomme aussi l'activité chez lui.
    const heureConnue = origine === 'connecteur' || origine === 'direct' || (origine === 'fichier' && i % 2 === 0);
    return {
      id: identifiant(),
      auteurId: u(auteur),
      date,
      debutLe: heureConnue ? `${date}T17:${10 + i}:00.000Z` : null,
      fuseau: heureConnue ? 'America/Montreal' : null,
      sport: i === 4 ? 'marche' : i === 21 ? 'autre' : 'course',
      terrain: TERRAINS_SORTIE[(i % 6) - 1] ?? null,
      sourceExterne: origine === 'connecteur' ? 'essai' : null,
      identifiantExterne: origine === 'connecteur' ? `essai-${i}` : null,
      versionSource: origine === 'connecteur' ? new Date(creeLe).toISOString() : null,
      chiffresCorriges: origine === 'connecteur' && i % 2 === 0,
      distincte: i === 16,
      type: choisir(TYPES_SORTIE).id,
      titre: `Sortie fictive ${i + 1}`,
      distanceM: distances[i % distances.length] as number,
      dureeS: durees[i % durees.length] as number,
      deniveleM: i % 4 === 0 ? null : ([0, 12.5, 1_234.5, 10_000][i % 4] ?? null),
      notes: i === 1 ? `${'Notes fictives longues. '.repeat(42)}`.slice(0, 1_000) : texte(1_000),
      ressenti: i % 5 === 0 ? 'Ressenti fictif, pour les tests.' : '',
      rpe: i % 3 === 0 ? (i % 10) + 1 : null,
      traceGps: null,
      traceMasquee: false,
      // Fréquence cardiaque : seulement sur un fichier importé, et seulement avec un accord « sante » actif.
      fcMoyenne: origine === 'fichier' && RANGS_ACCORD_SANTE.has(auteur) ? 128 + (i % 23) : null,
      fcMax: origine === 'fichier' && RANGS_ACCORD_SANTE.has(auteur) ? 128 + (i % 23) + 31 : null,
      cadenceMoyenne: null,
      empreinteFichier: null,
      tours: null,
      passages: null,
      origine,
      partage: partagee ? 'membres' : 'prive',
      partageLe: partagee ? new Date(creeLe + 5 * MINUTE).toISOString() : null,
      bravos,
      commentaires,
      masquee: partagee && (i === 7 || i === 12),
      creeLe: new Date(creeLe).toISOString(),
      modifieLe: new Date(creeLe + (i % 2) * 90 * MINUTE).toISOString(),
    };
  });
  const partagees = sorties.filter((s) => s.partage === 'membres');
  const sortieCommentee = partagees.find((s) => s.commentaires.length > 0);
  const sortieSignalee = partagees[0] as SortieStockee;

  const blocages: BlocageStocke[] = [
    [6, 7],
    [7, 6],
    [8, 5],
    [10, 6],
  ].map(([auteur, cible], i) => ({
    auteurId: u(auteur as number),
    cibleId: u(cible as number),
    creeLe: instant((50 + i) * JOUR),
  }));

  const motif = () => choisir(MOTIFS_SIGNALEMENT).id;
  const sortieSupprimee = identifiant();
  const signalement = (
    signaleParId: string | null,
    cibleType: SignalementStocke['cibleType'],
    cibleId: string,
    sortieId: string | null,
    statut: SignalementStocke['statut'],
    rang: number,
    cibleSupprimee = false,
  ): SignalementStocke => ({
    id: identifiant(),
    signaleParId,
    cibleType,
    cibleId,
    sortieId,
    motif: motif(),
    precision: texte(500),
    creeLe: instant((60 + rang) * JOUR),
    statut,
    cibleSupprimee,
    fermeLe: statut === 'ouvert' ? null : instant((60 + rang) * JOUR + 90 * MINUTE),
  });
  const commentaireSignale = sortieCommentee?.commentaires[0];
  const signalements: SignalementStocke[] = [
    signalement(u(5), 'sortie', sortieSignalee.id, sortieSignalee.id, 'ouvert', 0),
    signalement(u(7), 'sortie', sortieSignalee.id, sortieSignalee.id, 'ouvert', 1),
    ...(commentaireSignale && sortieCommentee
      ? [
          signalement(u(5), 'commentaire', commentaireSignale.id, sortieCommentee.id, 'classe', 2),
          // Un nouveau signalement ouvert sur la même cible reste admis : l'ancien est classé.
          signalement(u(5), 'commentaire', commentaireSignale.id, sortieCommentee.id, 'ouvert', 3),
        ]
      : []),
    // Auteur supprimé (null) : deux signalements ouverts sur la même cible restent admis, comme dans la base.
    signalement(null, 'membre', u(8), null, 'ouvert', 4),
    signalement(null, 'membre', u(8), null, 'ouvert', 5),
    signalement(u(9), 'sortie', sortieSupprimee, sortieSupprimee, 'traite', 6, true),
  ];

  const parametres: { discipline: Discipline; objectif: string; niveau: Niveau; semaines: number; jours: Jour[] }[] = [
    { discipline: 'route', objectif: '10km', niveau: 'debutant', semaines: 8, jours: [1, 3, 6] },
    { discipline: 'route', objectif: 'marathon', niveau: 'avance', semaines: 24, jours: [0, 1, 3, 4, 5, 6] },
    { discipline: 'trail', objectif: 'trail', niveau: 'intermediaire', semaines: 12, jours: [2, 5] },
    { discipline: 'piste', objectif: '1500m', niveau: 'intermediaire', semaines: 4, jours: [0, 2, 4, 6] },
    { discipline: 'route', objectif: 'semi', niveau: 'debutant', semaines: 10, jours: [1, 4, 6] },
  ];
  const plans: PlanStocke[] = parametres.map((p, i) => {
    const parametresPlan = {
      discipline: p.discipline,
      objectif: p.objectif,
      niveau: p.niveau,
      semaines: p.semaines,
      joursDisponibles: p.jours,
    };
    return {
      id: identifiant(),
      usagerId: u(3 + (i % 3)),
      creeLe: instant((70 + i) * JOUR),
      titre: titreDuPlan(parametresPlan),
      plan: genererPlan(parametresPlan),
    };
  });

  const coachs: CoachStocke[] = [1, 2].map((i) => ({
    usagerId: u(i),
    accordeLe: instant((5 + i) * JOUR),
    accordeParId: u(0),
  }));

  const affectation = (
    coach: number,
    athlete: number,
    statut: AffectationStockee['statut'],
    rang: number,
  ): AffectationStockee => ({
    id: identifiant(),
    coachId: u(coach),
    athleteId: u(athlete),
    statut,
    proposeeLe: instant((10 + rang) * JOUR),
    proposeeParId: u(0),
    repondueLe: statut === 'proposee' ? null : instant((11 + rang) * JOUR),
    termineeLe: statut === 'terminee' ? instant((40 + rang) * JOUR) : null,
  });
  const affectations: AffectationStockee[] = [
    affectation(1, 3, 'terminee', 0),
    affectation(2, 3, 'active', 1),
    affectation(1, 4, 'proposee', 2),
    affectation(2, 5, 'refusee', 3),
  ];

  const programme = (
    coach: number,
    athlete: number,
    statut: ProgrammeStocke['statut'],
    rang: number,
    contenu: string,
  ): ProgrammeStocke => ({
    id: identifiant(),
    coachId: u(coach),
    athleteId: u(athlete),
    titre: `Programme fictif ${rang + 1}`,
    contenu,
    statut,
    creeLe: instant((80 + rang) * JOUR),
    modifieLe: instant((81 + rang) * JOUR),
    publieLe: statut === 'brouillon' ? null : instant((81 + rang) * JOUR),
  });
  const programmes: ProgrammeStocke[] = [
    programme(1, 3, 'archive', 0, 'Programme fictif archivé.\nAucune allure cible.'),
    programme(2, 3, 'publie', 1, `${'Consigne fictive. '.repeat(220)}`.slice(0, 4_000)),
    programme(2, 3, 'brouillon', 2, texte(4_000) || 'Brouillon fictif.'),
  ];

  const evenement = (
    action: ActionAudit,
    acteurId: string,
    acteurRole: RoleActeur,
    cibleType: TypeCibleAudit,
    cibleId: string,
    decalage: number,
    signalementId: string | null = null,
  ): EvenementAudit => ({
    id: identifiant(),
    creeLe: instant(decalage),
    action,
    acteurId,
    acteurRole,
    cibleType,
    cibleId,
    signalementId,
  });
  const compteSupprime = identifiant();
  const ancienCoach = identifiant();
  const egal = 90 * JOUR;
  const audit: EvenementAudit[] = [
    evenement('coach.accorder', u(0), 'administrateur', 'membre', u(1), 6 * JOUR),
    evenement('coach.accorder', u(0), 'administrateur', 'membre', u(2), 7 * JOUR),
    evenement(
      'affectation.proposer',
      u(0),
      'administrateur',
      'affectation',
      (affectations[0] as AffectationStockee).id,
      10 * JOUR,
    ),
    evenement(
      'affectation.terminer',
      u(3),
      'membre',
      'affectation',
      (affectations[0] as AffectationStockee).id,
      40 * JOUR,
    ),
    // Deux décisions au même instant : l'ordre d'ajout les départage, dans les deux stockages.
    evenement(
      'contenu.masquer',
      u(0),
      'administrateur',
      'sortie',
      (sorties[7] as SortieStockee).id,
      egal,
      (signalements[0] as SignalementStocke).id,
    ),
    evenement(
      'signalement.classer',
      u(0),
      'administrateur',
      'sortie',
      (sorties[7] as SortieStockee).id,
      egal,
      (signalements[1] as SignalementStocke).id,
    ),
    evenement(
      'contenu.retablir',
      u(0),
      'administrateur',
      'commentaire',
      commentaireSignale?.id ?? identifiant(),
      91 * JOUR,
    ),
    evenement('coach.retirer', u(0), 'administrateur', 'membre', ancienCoach, 92 * JOUR),
    evenement('compte.supprimer', compteSupprime, 'membre', 'compte', compteSupprime, 93 * JOUR),
    // Contestations (C2) : la trace vise la décision, par identifiant, sans aucun texte.
    evenement('decision.contester', u(4), 'membre', 'decision', identifiant(), 94 * JOUR),
    evenement('contestation.accepter', u(0), 'administrateur', 'decision', identifiant(), 94 * JOUR + 60 * MINUTE),
    evenement('contestation.rejeter', u(0), 'administrateur', 'decision', identifiant(), 94 * JOUR + 90 * MINUTE),
    // Mesure sur un profil (migration 0007) : la trace vise le compte, par identifiant.
    evenement('profil.moderer', u(0), 'administrateur', 'membre', u(2), 95 * JOUR),
  ];

  // Jetons : empreintes fictives (aucun jeton réel ne leur correspond), un de chaque état.
  const empreinte = (n: number) => createHash('sha256').update(`jeton-fictif-${graine}-${n}`).digest('hex');
  const jetons: JetonStocke[] = [
    {
      empreinte: empreinte(4),
      type: 'changement-adresse',
      usagerId: u(7),
      creeLe: instant(96 * JOUR + 8 * MINUTE),
      expireLe: instant(97 * JOUR + 8 * MINUTE),
      utiliseLe: null,
      courrielARetablir: null,
    },
    {
      empreinte: empreinte(1),
      type: 'verification',
      usagerId: u(2),
      creeLe: instant(95 * JOUR),
      expireLe: instant(97 * JOUR),
      utiliseLe: null,
      courrielARetablir: null,
    },
    {
      empreinte: empreinte(2),
      type: 'reinitialisation',
      usagerId: u(3),
      creeLe: instant(95 * JOUR),
      expireLe: instant(95 * JOUR + 60 * MINUTE),
      utiliseLe: instant(95 * JOUR + 12 * MINUTE),
      courrielARetablir: null,
    },
    {
      empreinte: empreinte(3),
      type: 'reinitialisation',
      usagerId: u(3),
      creeLe: instant(95 * JOUR),
      expireLe: instant(95 * JOUR + 60 * MINUTE),
      utiliseLe: null,
      courrielARetablir: null,
    },
    // Lien « Ce n'était pas moi », envoyé à l'ancienne adresse du compte 9 : il la garde, jusqu'à sa purge.
    {
      empreinte: empreinte(5),
      type: 'retablissement-adresse',
      usagerId: u(9),
      creeLe: instant(96 * JOUR + 2 * MINUTE),
      expireLe: instant(103 * JOUR + 2 * MINUTE),
      utiliseLe: null,
      courrielARetablir: 'test-ancienne-adresse-9@example.test',
    },
  ];

  // Avis d'incident : texte fictif dans les deux langues, avec accents, retours à la ligne et un émoji.
  const contenuAvis = (numero: number): ContenuAvis => ({
    fr: {
      circonstances: `Incident fictif n° ${numero}, pour les tests : aucune donnée réelle.\nDeuxième ligne, accentuée : « été ».`,
      periode: 'Du 1er au 3 mars (période fictive)',
      renseignements: 'Adresse courriel et pseudo (catégories fictives).',
      consequences: 'Aucune : cet avis est fictif. 🏃',
      mesures: 'Mesures fictives, pour vérifier la migration.',
      conseils: 'Rien à faire : avis de test.',
    },
    en: {
      circonstances: `Fictional incident no. ${numero}, for tests: no real data.`,
      periode: 'March 1 to 3 (fictional period)',
      renseignements: 'Email address and username (fictional categories).',
      consequences: 'None: this notice is fictional.',
      mesures: 'Fictional measures, to check the migration.',
      conseils: 'Nothing to do: test notice.',
    },
  });
  const avisEnvoye: AvisIncidentStocke = {
    id: identifiant(),
    creeLe: instant(95 * JOUR),
    statut: 'envoye',
    cible: 'choisis',
    destinataires: [],
    contenu: contenuAvis(1),
    envoyeLe: instant(96 * JOUR + 10 * MINUTE),
    nombre: 2,
  };
  const avisIncidents: AvisIncidentStocke[] = [
    avisEnvoye,
    {
      id: identifiant(),
      creeLe: instant(97 * JOUR),
      statut: 'brouillon',
      cible: 'choisis',
      // Le compte supprimé depuis la préparation reste dans la liste ; il ne recevrait rien.
      destinataires: [u(3), compteSupprime, u(5)],
      contenu: contenuAvis(2),
      envoyeLe: null,
      nombre: null,
    },
    {
      id: identifiant(),
      creeLe: instant(97 * JOUR),
      statut: 'brouillon',
      cible: 'tous',
      destinataires: [],
      contenu: contenuAvis(3),
      envoyeLe: null,
      nombre: null,
    },
  ];
  audit.push(evenement('avis.envoyer', u(0), 'administrateur', 'avis', avisEnvoye.id, 96 * JOUR + 10 * MINUTE));

  // File d'envoi : tous les statuts, sans texte ; seuls les avis de changement (à l'ancienne adresse) et de
  // rétablissement (à l'adresse remplacée) gardent une adresse, jusqu'à leur envoi ; seuls les messages d'un avis
  // d'incident désignent cet avis.
  const courriel = (
    n: number,
    modele: CourrielStocke['modele'],
    statut: CourrielStocke['statut'],
    usager: number,
    tentatives: number,
  ): CourrielStocke => ({
    id: identifiant(),
    modele,
    usagerId: u(usager),
    creeLe: instant(96 * JOUR + n * MINUTE),
    aEnvoyerLe: instant(96 * JOUR + n * MINUTE + tentatives * 5 * MINUTE),
    perimeLe: instant(96 * JOUR + n * MINUTE + 60 * MINUTE),
    statut,
    tentatives,
    verrouilleLe: statut === 'en-cours' ? instant(96 * JOUR + n * MINUTE + 30_000) : null,
    traiteLe: ['envoye', 'echec', 'annule'].includes(statut) ? instant(96 * JOUR + n * MINUTE + 45_000) : null,
    erreur: statut === 'echec' || tentatives > 0 ? 'smtp-421' : null,
    destinataire: null,
    avisId: null,
  });
  const courriels: CourrielStocke[] = [
    courriel(1, 'verification', 'envoye', 0, 1),
    courriel(2, 'reinitialisation', 'en-attente', 3, 0),
    courriel(3, 'mot-de-passe-modifie', 'en-cours', 3, 1),
    courriel(4, 'verification', 'echec', 5, 5),
    courriel(5, 'reinitialisation', 'annule', 6, 2),
    courriel(6, 'moderation', 'envoye', 4, 1),
    courriel(7, 'changement-adresse', 'envoye', 7, 1),
    { ...courriel(8, 'adresse-modifiee', 'en-attente', 9, 0), destinataire: 'test-ancienne-adresse-10@example.test' },
    { ...courriel(9, 'adresse-retablie', 'en-attente', 8, 0), destinataire: 'test-adresse-remplacee-8@example.test' },
    { ...courriel(10, 'avis-incident', 'envoye', 2, 1), avisId: avisEnvoye.id },
    { ...courriel(10, 'avis-incident', 'en-attente', 4, 0), avisId: avisEnvoye.id },
  ];

  // Consentements : accord santé actif, retiré, retiré puis redonné sur le texte anglais (migration 0018) ;
  // avertissement du coaching lu par l'athlète qui a accepté ses coachs (une seule ligne active par type, même après
  // deux acceptations).
  const consentement = (
    usager: number,
    type: ConsentementStocke['type'],
    accorde: number,
    retire: number | null,
    langue: ConsentementStocke['langue'] = 'fr',
  ): ConsentementStocke => ({
    id: identifiant(),
    usagerId: u(usager),
    type,
    version: TEXTES_CONSENTEMENT[type].version,
    langue,
    accordeLe: instant(accorde * JOUR),
    retireLe: retire === null ? null : instant(retire * JOUR),
    causeFin: retire === null ? null : 'retrait',
  });
  const consentements: ConsentementStocke[] = [
    consentement(3, 'avertissement-coaching', 11, null),
    consentement(3, 'sante', 25, null),
    // Le bilan de récupération du compte 3 (plus bas) n'est gardé qu'avec cet accord exprès (#140).
    consentement(3, 'recuperation', 23, null),
    consentement(4, 'sante', 27, 28),
    consentement(5, 'sante', 26, 40),
    consentement(5, 'sante', 41, null, 'en'),
  ];

  // Décisions de modération (C2) : une par contenu masqué, avec chaque état de contestation ; une décision levée après
  // une contestation acceptée ; une décision dont la sortie a été supprimée depuis ; des mesures sur des profils
  // (migration 0007). Textes fictifs.
  type MesuresFictives = Pick<
    DecisionStockee,
    'pseudoRemplace' | 'ancienPseudo' | 'pseudoAttribue' | 'presentationRetiree' | 'anciennePresentation'
  >;
  const SANS_MESURE: MesuresFictives = {
    pseudoRemplace: false,
    ancienPseudo: '',
    pseudoAttribue: '',
    presentationRetiree: false,
    anciennePresentation: '',
  };
  const decision = (
    cibleType: DecisionStockee['cibleType'],
    cibleId: string,
    sortieId: string | null,
    auteurId: string,
    rang: number,
    contestation: DecisionStockee['contestation'],
    signalementId: string | null = null,
    mesures: MesuresFictives = SANS_MESURE,
  ): DecisionStockee => {
    const decideLe = (100 + rang) * JOUR;
    const contestee = contestation !== 'aucune';
    const repondue = contestation === 'acceptee' || contestation === 'rejetee';
    return {
      id: identifiant(),
      signalementId,
      cibleType,
      cibleId,
      sortieId,
      auteurId,
      regle: (REGLES_COMMUNAUTE[rang % REGLES_COMMUNAUTE.length] as (typeof REGLES_COMMUNAUTE)[number]).id,
      explication: `Explication fictive ${rang + 1} : ce contenu enfreint la règle citée.`,
      decideLe: instant(decideLe),
      etat: contestation === 'acceptee' ? 'levee' : 'en-vigueur',
      leveeLe: contestation === 'acceptee' ? instant(decideLe + 2 * JOUR) : null,
      contestation,
      contestationTexte: contestee ? `Contestation fictive ${rang + 1} : ce contenu respecte les règles.` : '',
      contesteLe: contestee ? instant(decideLe + JOUR) : null,
      reponse: repondue ? `Réponse fictive ${rang + 1} de l’équipe.` : '',
      reponduLe: repondue ? instant(decideLe + 2 * JOUR) : null,
      ...mesures,
    };
  };
  const contestations: DecisionStockee['contestation'][] = ['ouverte', 'rejetee', 'aucune'];
  const decisions: DecisionStockee[] = sorties
    .filter((s) => s.masquee)
    .map((s, i) => decision('sortie', s.id, s.id, s.auteurId, i, contestations[i % 3] ?? 'aucune'));
  for (const s of sorties) {
    for (const c of s.commentaires) {
      if (c.masque) decisions.push(decision('commentaire', c.id, s.id, c.auteurId, decisions.length, 'aucune'));
    }
  }
  const retablie = partagees.find((s) => !s.masquee && s.id !== sortieSignalee.id);
  if (retablie) {
    decisions.push(decision('sortie', retablie.id, retablie.id, retablie.auteurId, decisions.length, 'acceptee'));
  }
  const signalementTraite = signalements[signalements.length - 1] as SignalementStocke;
  decisions.push(
    decision('sortie', sortieSupprimee, sortieSupprimee, u(10), decisions.length, 'aucune', signalementTraite.id),
  );
  // Profils (migration 0007). Le pseudo attribué garde ici la marque « test- » des comptes fictifs, que l'outil de
  // migration exige ; l'application attribue « membre- » suivi de 6 chiffres hexadécimaux.
  const profil = (i: number) => usagers[i] as UsagerStocke;
  const retirerPseudo = (i: number, attribue: string): string => {
    const ancien = profil(i).pseudo;
    profil(i).pseudo = attribue;
    profil(i).pseudoNormalise = normaliserPseudo(attribue);
    return ancien;
  };
  const retirerPresentation = (i: number): string => {
    const ancienne = profil(i).biographie;
    profil(i).biographie = '';
    return ancienne;
  };
  // Pseudo remplacé et présentation retirée, sans contestation : les deux sont gardés.
  const attribue2 = 'test-membre-0a1b2c';
  decisions.push(
    decision('membre', u(2), null, u(2), decisions.length, 'aucune', null, {
      pseudoRemplace: true,
      ancienPseudo: retirerPseudo(2, attribue2),
      pseudoAttribue: attribue2,
      presentationRetiree: true,
      anciennePresentation: retirerPresentation(2),
    }),
  );
  // Présentation retirée, contestation ouverte : la présentation est gardée jusqu'à la réponse.
  decisions.push(
    decision('membre', u(1), null, u(1), decisions.length, 'ouverte', null, {
      ...SANS_MESURE,
      presentationRetiree: true,
      anciennePresentation: retirerPresentation(1),
    }),
  );
  // Pseudo remplacé, contestation acceptée : le pseudo d'origine a été rendu, la décision ne le garde plus.
  decisions.push(
    decision('membre', u(11), null, u(11), decisions.length, 'acceptee', null, {
      ...SANS_MESURE,
      pseudoRemplace: true,
      pseudoAttribue: 'test-membre-3d4e5f',
    }),
  );
  // Présentation retirée, contestation rejetée : le texte retiré n'est plus gardé ; une nouvelle présentation a été
  // écrite depuis.
  decisions.push(
    decision('membre', u(4), null, u(4), decisions.length, 'rejetee', null, {
      ...SANS_MESURE,
      presentationRetiree: true,
    }),
  );

  const profils: ProfilCoureurStocke[] = [
    {
      usagerId: u(3),
      discipline: 'route',
      objectif: 'Objectif fictif : tenir 40 minutes sans marcher.',
      niveau: 'debut',
      volumeHebdoMin: 90,
      disponibilites: 'Mardi et jeudi, données fictives.',
      historique: 'Historique fictif. Aucune performance réelle.',
      misAJourLe: instant(20 * JOUR),
      modulesTermines: '',
    },
  ];
  const abonnements: AbonnementStocke[] = [
    {
      usagerId: u(3),
      statut: 'actif',
      clientStripe: 'cus_fictif_3',
      abonnementStripe: 'sub_fictif_3',
      misAJourLe: instant(21 * JOUR),
      evenementLe: null,
      forfait: 'human-coach',
    },
    {
      usagerId: u(4),
      statut: 'impaye',
      clientStripe: null,
      abonnementStripe: null,
      misAJourLe: instant(22 * JOUR),
      evenementLe: null,
      forfait: 'human-coach',
    },
  ];
  const evenementsPaiement: EvenementPaiementStocke[] = [
    { id: 'evt_fictif_1', typeEvenement: 'customer.subscription.updated', recuLe: instant(21 * JOUR) },
  ];
  const messagesCoach: MessageCoachStocke[] = [
    {
      id: identifiant(),
      athleteId: u(3),
      coachId: u(2),
      auteurId: u(3),
      texte: 'Message fictif de l’athlète vers le coach.',
      creeLe: instant(23 * JOUR),
      alerteCode: null,
    },
  ];
  const synthesesHebdo: SyntheseHebdoStockee[] = [
    {
      usagerId: u(3),
      fin: '2026-01-28',
      seancesRpe: 2,
      charge: 80,
      suffisant: true,
      calculeLe: instant(24 * JOUR),
    },
  ];
  const alertesSuivi: AlerteSuiviStockee[] = [
    {
      id: identifiant(),
      athleteId: u(3),
      code: 'rpe-eleve',
      statut: 'a_valider_coach',
      fenetreFin: '2026-01-28',
      detail: 'Alerte fictive : deux séances à effort élevé.',
      motifDecision: null,
      detecteeLe: instant(24 * JOUR),
      decideeLe: null,
    },
  ];
  const preferencesRappels: PreferenceRappelStockee[] = [
    { usagerId: u(3), actif: false, delaiJours: 3, misAJourLe: instant(24 * JOUR) },
  ];
  const rappelsEnvoyes: RappelEnvoyeStocke[] = [
    {
      id: identifiant(),
      usagerId: u(3),
      creeLe: instant(25 * JOUR),
      luLe: null,
      motif: 'Rappel fictif : aucune séance notée depuis 3 jours.',
    },
  ];

  const club = vieDeClubFictive('club-fictif-1', 'sortie-club-fictive-1', [u(0), u(3), u(4), u(6)]);
  const challenges = campagnesFictives(sorties, u(0), [u(3), u(4), u(6), u(7), u(10)], u(9));
  const donnees: Donnees = {
    version: 1,
    usagers,
    sessions,
    sorties,
    blocages,
    signalements: [
      ...signalements,
      // Club signalé (migration 0019 : un seul système de signalement).
      {
        id: 'signalement-social-fictif-1',
        signaleParId: u(2),
        cibleType: 'club',
        cibleId: 'club-fictif-1',
        sortieId: null,
        motif: 'spam',
        precision: 'Signalement fictif.',
        creeLe: instant(4 * JOUR),
        statut: 'ouvert',
        cibleSupprimee: false,
        fermeLe: null,
      },
    ],
    audit,
    plans,
    coachs,
    affectations,
    programmes,
    jetons,
    courriels,
    consentements,
    decisions,
    avisIncidents,
    profils,
    abonnements,
    evenementsPaiement,
    messagesCoach,
    synthesesHebdo,
    alertesSuivi,
    preferencesRappels,
    rappelsEnvoyes,
    bilansRecuperation: [
      {
        athleteId: u(3),
        dateBilan: '2026-01-28',
        fatigue: 3,
        sommeilMin: null,
        qualiteSommeil: null,
        note: null,
        saisiLe: instant(24 * JOUR),
      },
    ] satisfies BilanRecuperationStocke[],
    clubs: [
      {
        id: 'club-fictif-1',
        nom: 'Club fictif',
        description: 'Club fictif pour la migration.',
        createurId: u(0),
        creeLe: instant(2 * JOUR),
        masque: false,
        slug: 'club-fictif',
        acces: 'prive',
        publication: 'membres',
        fuseau: 'Europe/Paris',
      },
    ],
    clubMembres: [
      { clubId: 'club-fictif-1', usagerId: u(0), role: 'admin', rejointLe: instant(2 * JOUR), avis: true },
      { clubId: 'club-fictif-1', usagerId: u(3), role: 'animateur', rejointLe: instant(3 * JOUR), avis: true },
      { clubId: 'club-fictif-1', usagerId: u(4), role: 'membre', rejointLe: instant(3 * JOUR), avis: false },
    ],
    challenges: [
      {
        id: 'challenge-fictif-1',
        clubId: 'club-fictif-1',
        titre: 'Challenge fictif',
        description: 'Challenge fictif pour la migration.',
        debut: '2026-01-06',
        fin: '2026-01-20',
        createurId: u(0),
        creeLe: instant(2 * JOUR),
        masque: false,
      },
    ],
    challengeParticipants: [{ challengeId: 'challenge-fictif-1', usagerId: u(0), rejointLe: instant(2 * JOUR) }],
    evenementsSportifs: [
      {
        id: 'evenement-fictif-1',
        titre: 'Événement fictif',
        lieu: 'Lieu fictif',
        debutLe: '2026-02-01',
        description: 'Événement fictif pour la migration.',
        createurId: u(1),
        creeLe: instant(3 * JOUR),
        masque: false,
        clubId: null,
        heure: null,
        fuseau: 'America/Montreal',
        annuleLe: null,
        rappeleLe: null,
      },
      {
        id: 'sortie-club-fictive-1',
        titre: 'Sortie de club fictive',
        lieu: 'Lieu fictif',
        debutLe: '2026-01-18',
        description: '',
        createurId: u(3),
        creeLe: instant(4 * JOUR),
        masque: false,
        clubId: 'club-fictif-1',
        heure: '08:30',
        fuseau: 'Europe/Paris',
        annuleLe: instant(9 * JOUR),
        rappeleLe: null,
      },
    ],
    evenementParticipants: [
      { evenementId: 'evenement-fictif-1', usagerId: u(1), rejointLe: instant(3 * JOUR), reponse: 'oui' },
      { evenementId: 'sortie-club-fictive-1', usagerId: u(3), rejointLe: instant(4 * JOUR), reponse: 'oui' },
      { evenementId: 'sortie-club-fictive-1', usagerId: u(0), rejointLe: instant(5 * JOUR), reponse: 'peut-etre' },
      { evenementId: 'sortie-club-fictive-1', usagerId: u(4), rejointLe: instant(5 * JOUR), reponse: 'non' },
    ],
    ...club,
    ...challenges,
    avis: [...club.avis, ...avisDeChallengeFictifs(u(3), challenges)],
    ...connecteursFictifs(u(3), u(4)),
    ...partenairesFictifs('campagne-fictive-1', u(0), [u(2), u(3), u(4)]),
    ...performanceLabFictif(u(1), u(2), sorties),
    ...stagesFictifs(u(0), [u(3), u(4)]),
    academieEssais: essaisFictifs(u(3)),
    ...organisationFictive(u(1), u(2), u(3), u(4)),
    ajustementsAllure: ecartsFictifs(affectations, plans),
    referencesAllure: referencesFictives(affectations, sorties),
    facturesAbonnement: [
      {
        id: 'facture-fictive-1',
        usagerId: u(3),
        forfait: 'human-coach' as const,
        statut: 'payee' as const,
        htCents: 3500,
        tpsCents: 175,
        tvqCents: 349,
        ttcCents: 4024,
        devise: 'CAD' as const,
        periodeDebut: instant(21 * JOUR),
        periodeFin: instant(0),
        stripeInvoiceId: null,
        creeLe: instant(21 * JOUR),
      },
    ],
    remboursementsAbonnement: [
      {
        id: 'remboursement-fictif-1',
        usagerId: u(3),
        factureId: 'facture-fictive-1',
        montantCents: 100,
        motif: 'Remboursement fictif de test.',
        stripeRefundId: null,
        creeLe: instant(20 * JOUR),
      },
    ],
    relancesPaiement: [
      {
        id: 'relance-fictive-1',
        usagerId: u(4),
        factureId: null,
        rang: 1,
        statut: 'envoyee' as const,
        creeLe: instant(22 * JOUR),
      },
    ],
  };
  // Comme après la migration 0029 : chaque ligne porte son suivi et son accord, ou null.
  rattacherAuxSuivis(donnees);
  return donnees;
}

/**
 * Écarts d'allure proposés sur un plan de la personne suivie (migration 0041) : un accepté et en vigueur, un annulé, un
 * refusé et un en attente. Le plan porte la version et les allures que cette histoire lui donne.
 */
function ecartsFictifs(
  affectations: readonly AffectationStockee[],
  plans: readonly PlanStocke[],
): Required<CollectionsDecrites>['ajustementsAllure'] {
  const suivi = affectations.find((a) => a.statut === 'active');
  const support = plans.find((p) => p.usagerId === suivi?.athleteId);
  if (!suivi || !support) throw new Error('Le jeu fictif n’a plus de suivi actif avec un plan.');
  const le = (jours: number) => new Date(Date.parse(suivi.proposeeLe) + jours * JOUR).toISOString();
  const [faite, prevue] = [le(9).slice(0, 10), '2027-01-12'];
  const touchee = (index: number, localDay: string, avant: number, ecart: number) => ({
    ...{ index, localDay },
    ...{ avant: [avant, avant], apres: [avant + ecart, avant + ecart] },
  });
  const ecart = {
    ...{ usagerId: suivi.athleteId, planId: support.id, affectationId: suivi.id, coachId: suivi.coachId },
    ...{ versionApres: null, seances: { v: 1 as const, items: [] }, annuleeLe: null, versionRetour: null },
  };
  const attente = { id: 'ecart-fictif-4', deltaSecKm: 6, proposeeLe: le(40) };
  const blocks = intervals({ count: 2, metres: 1000, recoverySeconds: 90, targetSecKm: 305 });
  Object.assign(support.plan, {
    version: 6,
    seancesStructurees: [
      { status: 'done', localDay: faite, blocks, index: 0 },
      { status: 'planned', localDay: prevue, blocks: structuredClone(blocks), index: 1 },
    ],
    proposition: {
      ...{ id: attente.id, affectationId: suivi.id, coachId: suivi.coachId, deltaSecKm: attente.deltaSecKm },
      ...{ version: 6, statut: 'proposee', creeLe: attente.proposeeLe },
    },
  } satisfies Partial<PlanStocke['plan']>);
  return [
    {
      ...{ ...ecart, id: 'ecart-fictif-1', statut: 'acceptee', deltaSecKm: 5, raison: 'Raison fictive : fatigue.' },
      ...{ versionAvant: 3, versionApres: 4, proposeeLe: le(2), decideeLe: le(3) },
      seances: { v: 1, items: [touchee(0, faite, 300, 5), touchee(1, prevue, 300, 5)] },
    },
    {
      ...{ ...ecart, id: 'ecart-fictif-2', statut: 'acceptee', deltaSecKm: -2.5, raison: 'Raison fictive : test.' },
      ...{ versionAvant: 4, versionApres: 5, proposeeLe: le(10), decideeLe: le(11) },
      ...{ seances: { v: 1, items: [touchee(1, prevue, 305, -2.5)] }, annuleeLe: le(12), versionRetour: 6 },
    },
    {
      ...{ ...ecart, id: 'ecart-fictif-3', statut: 'refusee', deltaSecKm: -4, raison: 'Raison fictive : progrès.' },
      ...{ versionAvant: 6, proposeeLe: le(20), decideeLe: le(21) },
    },
    { ...ecart, ...attente, statut: 'proposee', raison: 'Raison fictive : reprise.', versionAvant: 6, decideeLe: null },
  ];
}

/** Allures de référence fictives dans leurs quatre états ; la dernière attend le coach du suivi. */
function referencesFictives(
  affectations: readonly AffectationStockee[],
  sorties: readonly SortieStockee[],
): Required<CollectionsDecrites>['referencesAllure'] {
  const suivi = affectations.find((a) => a.statut === 'active');
  if (!suivi) throw new Error('Le jeu fictif n’a plus de suivi actif.');
  const sortie = sorties.find((s) => s.auteurId === suivi.athleteId && s.origine !== 'strava');
  const le = (jours: number) => new Date(Date.parse(suivi.proposeeLe) + jours * JOUR).toISOString();
  const seule = { usagerId: suivi.athleteId, origine: 'journal' as const, sortieId: null };
  const avant = { ...seule, affectationId: null, coachId: null };
  const demandee = { ...seule, affectationId: suivi.id, coachId: suivi.coachId };
  return [
    {
      ...{ ...avant, id: 'reference-fictive-1', version: 1, statut: 'remplacee', distanceM: 10_000, dureeS: 3180 },
      ...{ realiseeLe: le(-30).slice(0, 10), creeLe: le(-20), decideeLe: le(-20) },
    },
    {
      ...{ ...avant, id: 'reference-fictive-2', version: 2, statut: 'en-vigueur', distanceM: 5000, dureeS: 1520 },
      ...{ realiseeLe: le(-9).slice(0, 10), creeLe: le(-8), decideeLe: le(-8), sortieId: sortie?.id ?? null },
    },
    {
      ...{ ...demandee, id: 'reference-fictive-3', version: 3, statut: 'refusee', distanceM: 5010, dureeS: 1400 },
      ...{ realiseeLe: le(4).slice(0, 10), creeLe: le(5), decideeLe: le(6) },
    },
    {
      ...{ ...demandee, id: 'reference-fictive-4', version: 4, statut: 'a-valider', distanceM: 10_020, dureeS: 3060 },
      ...{ realiseeLe: le(30).slice(0, 10), creeLe: le(31), decideeLe: null },
    },
  ];
}

/** Deux scénarios fictifs pour une même course ; le premier a un ravitaillement noté. */
function strategiesFictives(
  objectifs: Required<CollectionsDecrites>['objectifsCourse'],
): Required<CollectionsDecrites>['strategiesCourse'] {
  const course = objectifs.find((o) => o.nature === 'course');
  if (!course?.distanceM) throw new Error('Le jeu fictif n’a plus de course parmi les objectifs.');
  const { usagerId, id: objectifId, distanceM, creeLe } = course;
  const items = [
    { distanceM: 4000, monteeM: 20 },
    { distanceM: distanceM - 4000, monteeM: 60 },
  ];
  const scenario = {
    ...{ usagerId, objectifId, distanceM, terrain: 'route' as const, troncons: { v: 1 as const, items } },
    ...{ creeLe, modifieLe: creeLe },
  };
  const profil = Array.from({ length: POINTS_PROFIL }, (_, i) => 20 + Math.round(30 * Math.sin(i / 9)));
  const eau = { placeM: 4000, prevu: 'Verre d’eau fictif', pris: 'Verre d’eau fictif' };
  return [
    {
      ...{ ...scenario, id: 'strategie-fictive-1', nom: 'Scénario fictif prudent', tempsS: 6400 },
      troncons: { ...scenario.troncons, profil },
      ravitaillements: { v: 1, items: [eau] },
    },
    {
      ...{ ...scenario, id: 'strategie-fictive-2', nom: 'Scénario fictif égal', tempsS: 6300 },
      ravitaillements: { v: 1, items: [] },
    },
  ];
}

/** Deux répétitions fictives d'une même course ; la seconde n'a qu'une note. */
function repetitionsFictives(
  objectifs: Required<CollectionsDecrites>['objectifsCourse'],
  sorties: readonly SortieStockee[],
): Required<CollectionsDecrites>['repetitionsCourse'] {
  const course = objectifs.find((o) => o.nature === 'course' && o.usagerId === sorties[0]?.auteurId && !o.sortieId);
  if (!course) throw new Error('Le jeu fictif n’a plus de course à venir pour ces sorties.');
  const { usagerId, id: objectifId, creeLe } = course;
  return sorties.map((sortie, i) => ({
    ...{ id: `repetition-fictive-${i + 1}`, usagerId, objectifId, sortieId: sortie.id },
    essais: { v: 1, items: i === 0 ? ['allure', 'ravitaillement'] : [] },
    ravitaillement: i === 0 ? 'Eau fictive au cinquième kilomètre.' : '',
    ...{ bilan: 'Note fictive de répétition.', creeLe, modifieLe: creeLe },
  }));
}

/** Stages fictifs dans leurs quatre états, et ce que deux personnes en ont demandé. */
function stagesFictifs(
  equipe: string,
  [lectrice, contactee]: readonly [string, string],
): Pick<Required<CollectionsDecrites>, 'stages' | 'stageJours' | 'stageInterets'> {
  const [debut, milieu, fin] = ['2026-01-20T09:00:00.000Z', '2026-01-24T09:00:00.000Z', '2026-02-13T09:00:00.000Z'];
  const stage = {
    id: 'stage-fictif-1',
    slug: 'stage-fictif',
    statut: 'publie' as const,
    titreFr: 'Stage fictif (test)',
    titreEn: 'Fictional camp (test)',
    resumeFr: 'Stage fictif pour les tests.',
    resumeEn: 'Fictional camp for tests.',
    lieuFr: 'Lieu fictif',
    lieuEn: 'Fictional place',
    descriptionFr: TEXTES_FICTIFS[0],
    descriptionEn: 'Fictional description.',
    encadrementFr: 'Encadrement fictif.',
    encadrementEn: 'Fictional coaching staff.',
    conditionsFr: TEXTES_FICTIFS[3],
    conditionsEn: 'Fictional conditions.',
    debut: '2026-05-15',
    fin: '2026-05-16',
    fuseau: 'America/Montreal',
    niveau: 'regulier' as const,
    places: 12,
    demandesMax: 30,
    contact: 'stages@example.test',
    version: 2,
    reluLe: milieu,
    reluParId: equipe,
    creeParId: equipe,
    creeLe: debut,
    modifieLe: milieu,
    publieLe: milieu,
    fermeLe: null,
    motifFermeture: null,
    archiveLe: null,
  };
  const jour = { stageId: stage.id, titreFr: 'Journée fictive', titreEn: 'Fictional day', texteEn: 'Fictional text.' };
  const demande = { stageId: stage.id, creeLe: milieu, accordVersion: ACCORD_INTERET.version, suspendueLe: null };
  return {
    stages: [
      stage,
      {
        ...stage,
        ...{ id: 'stage-fictif-2', slug: 'brouillon-fictif', statut: 'brouillon', titreFr: 'Brouillon fictif' },
        ...{ titreEn: '', resumeFr: '', resumeEn: '', lieuFr: '', lieuEn: '', descriptionFr: '', descriptionEn: '' },
        ...{ encadrementFr: '', encadrementEn: '', conditionsFr: '', conditionsEn: '', contact: '', niveau: 'tous' },
        ...{ places: null, demandesMax: null, version: 1, reluLe: null, reluParId: null, publieLe: null },
      },
      {
        ...stage,
        ...{ id: 'stage-fictif-3', slug: 'stage-annule-fictif', titreFr: 'Stage annulé fictif', statut: 'ferme' },
        ...{ fermeLe: fin, motifFermeture: 'annule' },
      },
      {
        ...stage,
        ...{ id: 'stage-fictif-4', slug: 'stage-archive-fictif', titreFr: 'Stage archivé fictif', statut: 'archive' },
        ...{ debut: '2026-02-01', fin: '2026-02-01', archiveLe: fin, creeParId: null },
      },
    ],
    stageJours: [
      { ...jour, numero: 1, texteFr: TEXTES_FICTIFS[1] },
      { ...jour, numero: 2, texteFr: TEXTES_FICTIFS[2] },
    ],
    stageInterets: [
      { ...demande, usagerId: lectrice, langue: 'fr', versionLue: 1, contacteLe: null },
      { ...demande, usagerId: contactee, langue: 'en', versionLue: 2, contacteLe: fin },
      // Suspendue par une reprise après sauvegarde : l'équipe ne la lit plus.
      {
        ...demande,
        ...{ stageId: 'stage-fictif-3', usagerId: lectrice, langue: 'fr', versionLue: 2 },
        ...{ contacteLe: null, suspendueLe: fin },
      },
    ],
  };
}

/** Un essai de quiz corrigé, et un autre laissé en cours. */
function essaisFictifs(usagerId: string): Required<CollectionsDecrites>['academieEssais'] {
  const commence = { usagerId, numero: 1, version: '1', commenceLe: '2026-01-24T09:00:00.000Z' };
  return [
    {
      ...commence,
      moduleId: 'lire-leffort',
      reponses: { 'calcul-charge': '200', 'effort-facile': 'de-5-a-7', 'sans-effort': 'gardee' },
      corrigeLe: '2026-01-24T09:05:00.000Z',
      correctes: 2,
      total: 3,
    },
    {
      ...commence,
      moduleId: 'alerte-charge',
      reponses: { 'hausse-charge': '700' },
      corrigeLe: null,
      correctes: null,
      total: null,
    },
  ];
}

/** Une organisation fictive : une personne l'administre, une autre en est membre, une troisième est invitée. */
function organisationFictive(
  administre: string,
  membre: string,
  invitee: string,
  partie: string,
): Pick<
  Required<CollectionsDecrites>,
  'organisations' | 'organisationMembres' | 'organisationInvitations' | 'organisationGestes'
> {
  const organisationId = 'organisation-fictive-1';
  const [debut, milieu, fin] = ['2026-01-12T09:00:00.000Z', '2026-01-14T09:00:00.000Z', '2026-01-28T09:00:00.000Z'];
  const geste = { organisationId, creeLe: milieu };
  return {
    organisations: [{ id: organisationId, nom: 'Organisation fictive', creeLe: debut, fermeeLe: null }],
    organisationMembres: [
      { organisationId, usagerId: administre, role: 'administration', rejointLe: debut, suspenduLe: null },
      { organisationId, usagerId: membre, role: 'membre', rejointLe: milieu, suspenduLe: fin },
    ],
    organisationInvitations: [{ organisationId, usagerId: invitee, role: 'gestion', creeLe: milieu, expireLe: fin }],
    organisationGestes: [
      { ...geste, id: 'geste-fictif-1', geste: 'invitation', acteurId: administre, cibleId: invitee, role: 'gestion' },
      { ...geste, id: 'geste-fictif-2', geste: 'depart', acteurId: partie, cibleId: partie, role: 'membre' },
      { ...geste, id: 'geste-fictif-3', geste: 'nom', acteurId: null, cibleId: null, role: null },
    ],
  };
}

/** Performance Lab fictif : profil, mesure, prévu, course, test, sélection, avis et rapport. Aucune personne réelle. */
function performanceLabFictif(coachPrefere: string, coachSecours: string, sorties: SortieStockee[]) {
  const sortie = sorties.find((s) => s.origine !== 'strava');
  if (!sortie) throw new Error('Sortie fictive manquante pour le Performance Lab.');
  const athleteId = sortie.auteurId;
  const coachId = athleteId === coachPrefere ? coachSecours : coachPrefere;
  const quand = '2026-12-20T15:00:00.000Z';
  const comparables = sorties.filter((s) => s.origine !== 'strava');
  const paire = comparables.flatMap((a) =>
    comparables.filter((b) => b.auteurId === a.auteurId && a.id < b.id).map((b) => [a, b] as const),
  )[0];
  if (!paire) throw new Error('Deux sorties fictives manquantes pour une comparaison.');
  const labTests = [
    {
      id: 'lab-test-fictif-1',
      usagerId: athleteId,
      protocole: '10km',
      contexte: 'Test fictif, validation humaine.',
      date: '2026-12-14',
      distanceM: 10_000,
      dureeS: 2520,
      valideHumain: true,
      saisiLe: quand,
      affectationId: 'suivi-fictif',
    },
  ];
  const contenu = composerRapport(
    { debut: lundiDe(sortie.date) ?? sortie.date, semaines: 2 },
    comparables.filter((s) => s.auteurId === athleteId).map((s) => ({ ...s, doublonDe: null, allure: '' })),
    labTests,
    quand.slice(0, 10),
  );
  const objectifsCourse: Required<CollectionsDecrites>['objectifsCourse'] = [
    {
      id: 'objectif-fictif-1',
      usagerId: athleteId,
      nature: 'course' as const,
      titre: 'Course fictive du parc',
      date: sortie.date,
      fuseau: 'America/Montreal',
      distanceM: 21_097.5,
      priorite: 'B' as const,
      objectifS: 6300,
      terrain: 'mixte' as const,
      note: 'Note fictive.',
      etat: 'couru' as const,
      resultatS: 6275,
      sortieId: sortie.id,
      creeLe: quand,
      modifieLe: quand,
    },
    {
      id: 'objectif-fictif-2',
      usagerId: athleteId,
      nature: 'personnel' as const,
      titre: 'But fictif',
      date: '2027-06-01',
      fuseau: 'Europe/Paris',
      distanceM: null,
      priorite: 'C' as const,
      objectifS: null,
      terrain: null,
      note: '',
      etat: 'prevu' as const,
      resultatS: null,
      sortieId: null,
      creeLe: quand,
      modifieLe: quand,
    },
    {
      id: 'objectif-fictif-3',
      usagerId: paire[0].auteurId,
      nature: 'course' as const,
      titre: 'Course fictive du lac',
      date: '2027-05-02',
      fuseau: 'America/Montreal',
      distanceM: 10_000,
      priorite: 'A' as const,
      objectifS: 3000,
      terrain: null,
      note: '',
      etat: 'prevu' as const,
      resultatS: null,
      sortieId: null,
      creeLe: quand,
      modifieLe: quand,
    },
  ];
  return {
    labProfils: [
      {
        usagerId: athleteId,
        version: 1,
        discipline: 'route',
        objectif: '10 km fictif',
        enregistreLe: quand,
      },
    ],
    labMesures: [
      {
        id: 'lab-mesure-fictive-1',
        usagerId: athleteId,
        type: 'allure',
        valeur: 240,
        unite: 's/km',
        provenance: 'mesuree' as const,
        mesureLe: quand,
        corrigeeLe: null,
        supprimeeLe: null,
      },
    ],
    labPrevus: [
      {
        id: 'lab-prevu-fictif-1',
        usagerId: athleteId,
        date: '2026-12-21',
        dureeS: 2460,
        distanceM: 10_000,
      },
    ],
    labCourses: [
      {
        usagerId: athleteId,
        date: '2026-12-28',
        distanceM: 10_000,
        objectifS: 2400,
        resultatS: null,
        passages: { v: 1, nature: 'estimation' },
        affectationId: null,
      },
    ],
    labTests,
    labConditions: [
      { sortieId: sortie.id, usagerId: athleteId, temperatureC: -4, vent: 'modere' as const, modifieLe: quand },
    ],
    labComparaisons: [
      {
        id: 'comparaison-fictive-1',
        usagerId: paire[0].auteurId,
        sortieAId: paire[0].id,
        sortieBId: paire[1].id,
        note: 'Note fictive de comparaison.',
        creeLe: quand,
      },
    ],
    labRapports: [
      {
        id: 'rapport-fictif-1',
        usagerId: athleteId,
        titre: 'Rapport fictif de décembre',
        note: 'Note fictive et privée du rapport.',
        debut: contenu.blocs.apres.debut,
        fin: contenu.blocs.apres.fin,
        contenu,
        creeLe: quand,
      },
    ],
    labRapportsPartages: [
      {
        id: 'partage-rapport-fictif-1',
        usagerId: athleteId,
        rapportId: 'rapport-fictif-1',
        affectationId: 'suivi-fictif',
        accordeLe: quand,
        retireLe: null,
      },
    ],
    chaussures: [
      {
        id: 'chaussure-fictive-1',
        usagerId: athleteId,
        nom: 'Paire fictive',
        distanceInitialeM: 120_000,
        ajouteeLe: quand,
        rangeeLe: null,
      },
    ],
    sortiesChaussures: [{ sortieId: sortie.id, usagerId: athleteId, chaussureId: 'chaussure-fictive-1' }],
    revocations: [
      {
        id: 'revocation-fictive-1',
        numero: 1,
        type: 'ouverture' as const,
        compte: 'empreinte-fictive',
        objet: 'empreinte-fictive',
        le: quand,
        precedente: '',
        empreinte: 'empreinte-fictive',
        finLot: 1,
        temoinLe: null,
      },
    ],
    objectifsCourse,
    strategiesCourse: strategiesFictives(objectifsCourse),
    repetitionsCourse: repetitionsFictives(objectifsCourse, paire),
    labSelection: [{ usagerId: athleteId, sortieId: sortie.id }],
    partagesSuivi: [
      {
        id: 'partage-fictif-1',
        usagerId: athleteId,
        affectationId: 'suivi-fictif',
        categorie: 'plans' as const,
        accordeLe: quand,
        retireLe: null,
      },
    ],
    coachEchanges: [
      {
        id: 'coach-echange-fictif-1',
        usagerId: athleteId,
        question: 'Quel est mon volume fictif ?',
        reponse: 'Réponse fictive du coach déterministe.',
        intention: 'volume',
        creeLe: quand,
      },
    ],
    labAvis: [
      {
        id: 'lab-avis-fictif-1',
        athleteId,
        coachId,
        texte: 'Avis fictif publié.',
        date: '2026-12-22',
        statut: 'publie' as const,
        creeLe: quand,
        publieLe: quand,
        affectationId: 'suivi-fictif',
      },
      {
        id: 'lab-avis-fictif-2',
        athleteId,
        coachId,
        texte: 'Brouillon fictif.',
        date: '2026-12-23',
        statut: 'brouillon' as const,
        creeLe: quand,
        publieLe: null,
        affectationId: 'suivi-fictif',
      },
    ],
  };
}
