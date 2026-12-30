/**
 * Scénarios de panne : pour chaque action serveur du site, un formulaire qui aboutit quand tout va bien, le compte qui
 * l'envoie et les données qu'il lui faut. tests/unit/ux-panne-toutes-actions.test.ts les rejoue en coupant le stockage à
 * chaque appel. Une action neuve sans scénario fait échouer cette suite.
 *
 * Les données de départ (« mondes ») se fabriquent en jouant les actions elles-mêmes. Tout est fictif.
 */
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { LANGUES_AVIS, nomChamp, RUBRIQUES_AVIS } from '@/lib/domain/avis-incident';
import { VALIDATIONS_CONCOURS } from '@/lib/domain/concours';
import { ESSAIS_MAX } from '@/lib/domain/essais';
import { repereDuPlan } from '@/lib/domain/plans-enregistres';
import { ACCORD_INTERET, champDuJour, TEXTES_JOUR, TEXTES_STAGE } from '@/lib/domain/stages';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import type { Stockage } from '@/lib/serveur/depots';
import { objectifDe } from '@/lib/serveur/objectifs';
import { alluresDe, planDe } from '@/lib/serveur/plans-enregistres';
import { referenceDe } from '@/lib/serveur/references-allure';
import { codeCourant } from '@/lib/serveur/second-facteur';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { repetitionsDe } from '@/lib/serveur/repetitions-course';
import { strategieDe } from '@/lib/serveur/strategies-course';

export type Champs = Readonly<Record<string, string | readonly string[]>>;
export type Depots = Parameters<Parameters<Stockage['transaction']>[0]>[0];

/** Ce que les scénarios lisent de l'état rendu par une action. */
export interface Etat {
  message?: string;
  erreurs?: Record<string, string>;
  reussi?: boolean;
  etape?: string;
  valeurs?: Record<string, string>;
  enrolement?: { secret: string; codes: readonly string[] };
  lien?: { adresse: string };
  compte?: unknown;
}

/** Données d'un monde : identifiants relevés pendant sa fabrication, et jetons, jamais en clair dans le fichier. */
export type Notes = Readonly<Record<string, string>>;

export interface Atelier {
  /** Joue une action par son formulaire et exige qu'elle aboutisse. */
  jouer(action: string, qui: string | null, champs?: Champs): Promise<Etat>;
  /** Identifiant (ou autre champ) de la ligne que la dernière action a ajoutée à cette collection. */
  neuf(collection: string, champ?: string): string;
  /** Ligne d'une collection, par son identifiant. */
  ligne(collection: string, id: string): Record<string, unknown>;
  /** Identifiant de la première ligne d'une collection qui a ces champs. */
  premier(collection: string, champs: Readonly<Record<string, string>>): string;
  /** Rouvre la session d'un compte, quand un geste les a toutes fermées. */
  ouvrirSession(qui: string): Promise<void>;
  ecrire(action: (d: Depots) => Promise<unknown>): Promise<void>;
  noter(nom: string, valeur: string): void;
  note(nom: string): string;
  /** Règle l'heure du serveur. */
  heure(iso: string): void;
  stockage: Stockage;
}

export interface Monde {
  /** Monde de départ ; sans lui, les comptes seuls. */
  sur?: string;
  batir(m: Atelier): Promise<void>;
}

export interface Scenario {
  action: string;
  /** Variante, quand une action a plusieurs gestes. */
  cas?: string;
  monde?: string;
  /** Compte qui envoie le formulaire ; null : personne n'est connecté. */
  qui: string | null;
  champs?: (note: (nom: string) => string) => Champs;
  /** Champs dont la saisie n'est pas la même en anglais. */
  enAnglais?: Champs;
  /** Saisies visibles et non secrètes : elles reviennent avec la réponse. Une liste cochée revient en JSON. */
  garde?: readonly string[];
  /** Champs dont la valeur ne revient jamais. */
  secrets?: readonly string[];
  /** L'action lit sans rien écrire. */
  lecture?: true;
  /** Page de l'équipe, en français seulement. */
  equipe?: true;
  /** Second facteur en attente : jeton du défi. */
  defi?: string;
  heure?: string;
  /**
   * Appels permis après la panne : 0, sauf pour la file des réceptions, qui note l'échec d'un message sans l'appliquer
   * une seconde fois (lib/serveur/receptions.ts, « noterEchec »).
   */
  suites?: 1;
  /** Ce qu'un résultat incertain doit dire en plus : le doute penche du côté le plus sûr. */
  doute?: Readonly<{ fr: RegExp; en?: RegExp }>;
  /** « connexion » : la réponse dit que la personne n'est pas connectée. « deconnexion » : elle l'est, ici, toujours. */
  reponse?: 'connexion' | 'deconnexion';
}

/** Jour ordinaire des scénarios : lundi 28 décembre 2026, 10 h à Montréal. */
export const MAINTENANT = '2026-12-28T15:00:00.000Z';
export const APRES_CHALLENGE = '2027-01-10T15:00:00.000Z';
export const COMPTES = ['ana', 'bob', 'cara', 'dan', 'coach', 'equipe', 'marque'] as const;
/** Compte qui n'a pas accepté la politique en vigueur, et compte dont l'adresse n'est pas confirmée. */
export const COMPTE_ANCIEN = 'ancien';
export const COMPTE_NEUF = 'nouvelle';

export const MOT_DE_PASSE = 'Foulee-fictive-de-decembre-42';
const AUTRE_MOT_DE_PASSE = 'Autre-foulee-fictive-de-janvier-43';
const FUSEAU = 'America/Montreal';
const TOUJOURS = '2099-01-01T00:00:00.000Z';

const SORTIE: Champs = {
  sortieId: '',
  date: '2026-12-20',
  type: 'facile',
  titre: 'Sortie fictive',
  distance: '10',
  duree: '50:00',
  denivele: '',
  notes: 'Notes fictives.',
  ressenti: '',
  rpe: '',
  sport: 'course',
  terrain: '',
};
const CLUB: Champs = {
  nom: 'Club fictif',
  description: 'Un club de test.',
  acces: 'public',
  publication: 'equipe',
  fuseau: FUSEAU,
};
const SORTIE_CLUB: Champs = {
  titre: 'Sortie du mardi',
  lieu: 'Parc fictif',
  debutLe: '2027-01-05',
  heure: '08:00',
  description: 'Allure facile.',
};
const CHALLENGE: Champs = {
  titre: 'Challenge fictif',
  description: 'Courir trois fois.',
  debut: '2026-12-28',
  fin: '2027-01-10',
};
const EVENEMENT: Champs = {
  titre: 'Rendez-vous fictif',
  lieu: 'Parc fictif',
  debutLe: '2027-01-05',
  description: 'Rendez-vous de test.',
};
const PLAN: Champs = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: '8',
  jours: ['1', '3', '5', '6'],
  sortieLongueJour: '6',
  dureeDepartMin: '60',
};
const SEANCE: Champs = { localDay: '2026-12-29', count: '4', metres: '400', recoverySeconds: '90', target: '4:00' };
const OBJECTIF: Champs = {
  nature: 'course',
  titre: '',
  date: '2027-03-14',
  fuseau: FUSEAU,
  distance: '10000',
  autreDistance: '',
  priorite: 'A',
  temps: '48:00',
  terrain: '',
  note: 'Note fictive.',
};
const CAMPAGNE: Champs = {
  slug: 'essai-collectif',
  titreFr: 'Essai collectif',
  titreEn: 'Collective trial',
  accrocheFr: 'Accroche d’essai.',
  accrocheEn: 'Trial tagline.',
  descriptionFr: 'Description d’essai.',
  descriptionEn: 'Trial description.',
  debut: '2026-12-01',
  fin: '2026-12-31',
  fuseau: FUSEAU,
  objectifKm: '100',
};
const REGLEMENT: Champs = {
  distanceMinKm: '1',
  'sport-course': 'on',
  'terrain-route': 'on',
  saisieManuelle: 'on',
  depuis: 'inscription',
  plafondJourKm: '',
  delaiCorrectionJours: '2',
  effetLe: '',
  resumeFr: '',
  resumeEn: '',
};
const STAGE: Champs = {
  slug: 'stage-essai',
  debut: '2027-05-14',
  fin: '2027-05-15',
  fuseau: FUSEAU,
  niveau: 'tous',
  places: '10',
  demandesMax: '',
  contact: 'stages@example.test',
  ...Object.fromEntries(TEXTES_STAGE.map((champ) => [champ, `Texte fictif (${champ}).`])),
};
const JOURS_DU_STAGE: Champs = Object.fromEntries(
  [1, 2].flatMap((numero) => TEXTES_JOUR.map((champ) => [champDuJour(numero, champ), `Jour ${numero}, ${champ}.`])),
);
const MARQUE: Champs = {
  nom: 'Marque d’essai',
  site: 'https://marque.example.test/course',
  presentationFr: 'Présentation fictive.',
  presentationEn: 'Fictional introduction.',
};
const PARTENARIAT: Champs = { texteFr: 'Texte fictif.', texteEn: 'Fictional text.', brief: 'Consigne fictive.' };
const LOT: Champs = {
  titreFr: 'Sac d’essai',
  titreEn: 'Trial bag',
  detailsFr: 'Taille unique.',
  detailsEn: 'One size.',
  quantite: '2',
  valeur: '49,99',
  semaine: '1',
};
const CODE: Champs = {
  titreFr: 'Dix pour cent',
  titreEn: 'Ten per cent',
  conditionsFr: 'Une fois par personne.',
  conditionsEn: 'Once per person.',
  code: 'ESSAI-10',
  debut: '2026-12-08',
  fin: '2026-12-31',
  acces: 'inscrits',
};
const DEMANDE: Champs = {
  entreprise: 'Entreprise d’essai',
  nom: 'Personne d’essai',
  courriel: 'contact@entreprise.example.test',
  message: 'Nous aimerions soutenir un challenge de course à pied.',
  accord: 'on',
};
const REPETITION = { ravitaillement: 'Eau fictive', bilan: 'Bilan fictif' };
const STRATEGIE: Champs = {
  distance: '10',
  temps: '50:00',
  terrain: 'route',
  fin1: '4',
  montee1: '20',
  fin2: '6',
  montee2: '100',
  monteeArrivee: '0',
  nom: 'Stratégie fictive',
};
const PROFIL: Champs = {
  discipline: 'route',
  objectif: 'Objectif fictif',
  niveau: 'regulier',
  volumeHebdoMin: '120',
  disponibilites: 'Mardi, jeudi',
  historique: 'Historique fictif.',
};
const RAPPORT: Champs = { titre: 'Rapport fictif', debut: '2026-12-14', semaines: '1', note: 'Note fictive.' };
const QUIZ: Champs = {
  module: 'lire-leffort',
  numero: '1',
  version: '1',
  'reponse-calcul-charge': '200',
  'reponse-effort-facile': 'de-1-a-4',
  'reponse-sans-effort': 'gardee',
};
const REPONSES_QUIZ = ['reponse-calcul-charge', 'reponse-effort-facile', 'reponse-sans-effort'];
const AVIS_INCIDENT: Champs = {
  cible: 'choisis',
  destinataires: 'test-ana\ntest-bob',
  ...Object.fromEntries(
    LANGUES_AVIS.flatMap((langue) =>
      RUBRIQUES_AVIS.map((rubrique) => [nomChamp(langue, rubrique), `Texte fictif pour la rubrique ${rubrique}.`]),
    ),
  ),
};
const EXPLICATION = 'Texte de test : lien commercial répété dans les notes de la sortie.';
const CONTESTATION = 'Texte de test : ce lien menait à la page de mon club, sans rien vendre.';
const CATEGORIES: Champs = { journal: 'on', plans: 'on', tests: 'on', objectif: 'on', sommeil: 'on' };
const REGLAGES_AVIS: Champs = {
  nouvellesSorties: 'on',
  changements: 'on',
  rappels: 'on',
  publications: 'on',
  challenges: 'on',
  rappelsChallenge: 'on',
  courriel: 'on',
};
const nomsDe = (champs: Champs) => Object.keys(champs);

/** Empreinte de ce qu'une page montre d'un objectif ou d'une stratégie : un envoi sans elle est refusé. */
const versionObjectif = async (id: string) => String((await objectifDe('ana', id))?.objectif.version);
const versionStrategie = async (id: string) => String((await strategieDe('ana', id))?.strategie.version);
const versionRepetition = async (id: string) => String((await repetitionsDe('ana', id))?.repetitions[0]?.version);

const jeton = (type: 'verification' | 'reinitialisation' | 'changement-adresse' | 'retablissement-adresse') =>
  `lien-${type}-fictif`;

export const MONDES: Readonly<Record<string, Monde>> = {
  comptes: { batir: async () => undefined },

  journal: {
    async batir(m) {
      await m.jouer('journal.enregistrerSortie', 'ana', SORTIE);
      m.noter('sortie', m.neuf('sorties'));
      await m.jouer('journal.enregistrerSortie', 'ana', { ...SORTIE, date: '2026-12-26', duree: '52:00' });
      m.noter('autreSortie', m.neuf('sorties'));
    },
  },
  trace: {
    sur: 'journal',
    async batir(m) {
      const trace = { v: 1, w: 1000, h: 600, pts: [[0, 0], [10, 10]] } as never; // prettier-ignore
      await m.ecrire((d) => d.sorties.definirTrace(m.note('sortie'), trace));
    },
  },
  partage: {
    sur: 'journal',
    async batir(m) {
      const sortieId = m.note('sortie');
      await m.jouer('journal.changerPartage', 'ana', { sortieId, partage: 'membres', consentement: 'on' });
      await m.jouer('communaute.commenterSortie', 'bob', { sortieId, texte: 'Belle sortie fictive.' });
      const [commentaire] = m.ligne('sorties', sortieId).commentaires as { id: string }[];
      m.noter('commentaire', commentaire?.id ?? '');
    },
  },
  suspendus: {
    sur: 'partage',
    batir: (m) => m.ecrire((d) => d.sorties.suspendreCommentaires(MAINTENANT as never)),
  },
  signalement: {
    sur: 'partage',
    async batir(m) {
      const cible = { cibleType: 'sortie', cibleId: m.note('sortie'), sortieId: '' };
      await m.jouer('communaute.signalerContenu', 'bob', { ...cible, motif: 'spam', precision: '' });
      m.noter('signalement', m.neuf('signalements'));
    },
  },
  decision: {
    sur: 'signalement',
    async batir(m) {
      const mesure = { decision: 'masquer', regle: 'spam', explication: EXPLICATION };
      await m.jouer('administration.appliquerDecision', 'equipe', { signalementId: m.note('signalement'), ...mesure });
      m.noter('decision', m.neuf('decisions'));
    },
  },
  contestation: {
    sur: 'decision',
    async batir(m) {
      const champs = { decisionId: m.note('decision'), texte: CONTESTATION };
      await m.jouer('moderation.contesterUneDecision', 'ana', champs);
    },
  },
  blocage: {
    batir: async (m) => void (await m.jouer('communaute.bloquerMembre', 'bob', { cibleId: 'ana' })),
  },
  profil: {
    async batir(m) {
      await m.jouer('onboarding.enregistrerProfilCoureur', 'ana', PROFIL);
      // Le module « Lire l'effort » se valide après une séance dont l'effort est noté.
      await m.jouer('journal.enregistrerSortie', 'ana', { ...SORTIE, ressenti: 'bien', rpe: '4' });
    },
  },
  accords: {
    async batir(m) {
      await m.jouer('consentements.donnerAccordSante', 'ana', { accord: 'on' });
      await m.jouer('consentements.donnerAccordRecuperation', 'ana', { accord: 'on' });
    },
  },

  club: {
    async batir(m) {
      await m.jouer('clubs.actionCreerClub', 'ana', CLUB);
      m.noter('club', m.neuf('clubs'));
      m.noter('slug', String(m.ligne('clubs', m.note('club')).slug));
      const club = { clubId: m.note('club'), slug: m.note('slug') };
      await m.jouer('clubs.actionClub', 'bob', { ...club, geste: 'rejoindre' });
    },
  },
  'club-ecoute': {
    sur: 'club',
    async batir(m) {
      const club = { clubId: m.note('club'), slug: m.note('slug') };
      await m.jouer('clubs.actionEcouterClub', 'bob', { ...club, avis: 'oui' });
      await m.jouer('clubs.actionPublier', 'ana', { ...club, texte: 'Nouvelle fictive du club.' });
      m.noter('publication', m.neuf('clubPublications'));
    },
  },
  'club-invitation': {
    sur: 'club',
    async batir(m) {
      const club = { clubId: m.note('club'), slug: m.note('slug') };
      const { lien } = await m.jouer('clubs.actionCreerInvitation', 'ana', { ...club, jours: '7', places: '10' });
      m.noter('jetonClub', lien?.adresse.split('/').at(-1) ?? '');
      m.noter('invitation', m.neuf('clubInvitations'));
    },
  },
  'club-exclusion': {
    sur: 'club',
    async batir(m) {
      const club = { clubId: m.note('club'), slug: m.note('slug') };
      await m.jouer('clubs.actionRetirerMembre', 'ana', { ...club, usagerId: 'bob' });
    },
  },
  'sortie-club': {
    sur: 'club',
    async batir(m) {
      const club = { clubId: m.note('club'), slug: m.note('slug') };
      await m.jouer('sorties-club.actionProposerSortie', 'ana', { ...club, ...SORTIE_CLUB });
      m.noter('sortieClub', m.neuf('evenementsSportifs'));
    },
  },
  'sortie-annulee': {
    sur: 'sortie-club',
    async batir(m) {
      await m.jouer('sorties-club.actionAnnulerSortie', 'ana', { evenementId: m.note('sortieClub') });
    },
  },
  challenge: {
    async batir(m) {
      await m.jouer('social.actionCreerChallenge', 'ana', { ...CHALLENGE, clubId: '' });
      m.noter('challenge', m.neuf('challenges'));
    },
  },
  'challenge-rejoint': {
    sur: 'challenge',
    async batir(m) {
      const champs = { challengeId: m.note('challenge'), geste: 'rejoindre' };
      await m.jouer('social.actionChallenge', 'bob', champs);
    },
  },
  evenement: {
    async batir(m) {
      await m.jouer('social.actionCreerEvenement', 'ana', EVENEMENT);
      m.noter('evenement', m.neuf('evenementsSportifs'));
    },
  },
  'evenement-rejoint': {
    sur: 'evenement',
    async batir(m) {
      const champs = { evenementId: m.note('evenement'), geste: 'rejoindre' };
      await m.jouer('social.actionEvenement', 'bob', champs);
    },
  },

  'role-coach': {
    batir: async (m) => void (await m.jouer('coaching.accorderRole', 'equipe', { pseudo: 'test-coach' })),
  },
  proposition: {
    sur: 'role-coach',
    async batir(m) {
      const champs = { coachPseudo: 'test-coach', athletePseudo: 'test-ana' };
      await m.jouer('coaching.proposerAffectationEquipe', 'equipe', champs);
      m.noter('affectation', m.neuf('affectations'));
    },
  },
  suivi: {
    sur: 'proposition',
    async batir(m) {
      const champs = { affectationId: m.note('affectation'), reponse: 'accepter', avertissement: 'on' };
      await m.jouer('coaching.repondreProposition', 'ana', champs);
      await m.jouer('coaching.definirPartages', 'ana', { affectationId: m.note('affectation'), ...CATEGORIES });
    },
  },
  programme: {
    sur: 'suivi',
    async batir(m) {
      const programme = { programmeId: '', titre: 'Programme fictif', contenu: 'Trois sorties faciles.' };
      const champs = { affectationId: m.note('affectation'), ...programme, versionLue: '' };
      await m.jouer('coaching.enregistrerProgrammeCoach', 'coach', champs);
      m.noter('programme', m.neuf('programmes'));
      m.noter('versionProgramme', String(m.ligne('programmes', m.note('programme')).modifieLe));
    },
  },
  alerte: {
    sur: 'suivi',
    async batir(m) {
      await m.jouer('consentements.donnerAccordRecuperation', 'ana', { accord: 'on' });
      await m.ecrire((d) =>
        d.alertesSuivi.inserer({
          id: 'alerte-fictive',
          athleteId: 'ana',
          code: 'rpe-eleve',
          statut: 'a_valider_coach',
          fenetreFin: '2026-12-27',
          detail: 'Fictif.',
          detecteeLe: MAINTENANT,
          decideeLe: null,
          affectationId: m.note('affectation'),
        } as never),
      );
    },
  },
  rappel: {
    batir: (m) =>
      m.ecrire((d) =>
        d.rappelsEnvoyes.inserer({
          id: 'rappel-fictif',
          usagerId: 'ana',
          creeLe: MAINTENANT,
          luLe: null,
          motif: 'inactivite',
        } as never),
      ),
  },

  plan: {
    async batir(m) {
      await m.jouer('plans.enregistrerPlan', 'ana', PLAN);
      m.noter('plan', m.neuf('plans'));
    },
  },
  seance: {
    sur: 'plan',
    async batir(m) {
      await m.jouer('plans.ajouterSeanceAuPlan', 'ana', { planId: m.note('plan'), ...SEANCE });
    },
  },
  'plan-suivi': {
    sur: 'suivi',
    async batir(m) {
      await m.jouer('plans.enregistrerPlan', 'ana', PLAN);
      m.noter('plan', m.neuf('plans'));
      await m.jouer('plans.ajouterSeanceAuPlan', 'ana', { planId: m.note('plan'), ...SEANCE });
      const garde = await planDe('ana', m.note('plan'));
      if (garde) m.noter('repere', repereDuPlan(garde.plan));
    },
  },
  'allure-proposee': {
    sur: 'plan-suivi',
    async batir(m) {
      const planId = m.note('plan');
      const ecart = { deltaSecKm: '5', raison: 'Raison fictive.', [`vu:${planId}`]: m.note('repere') };
      await m.jouer('plans.proposerEcartCoach', 'coach', { affectationId: m.note('affectation'), planId, ...ecart });
      const garde = await planDe('ana', planId);
      if (garde) m.noter('repere', repereDuPlan(garde.plan));
    },
  },
  'allure-ajustee': {
    sur: 'allure-proposee',
    async batir(m) {
      const champs = { planId: m.note('plan'), decision: 'accepter', vu: m.note('repere') };
      await m.jouer('plans.deciderProposition', 'ana', champs);
      const [plan] = await alluresDe('ana');
      m.noter('repere', plan?.vu ?? '');
      m.noter('ajustement', plan?.historique[0]?.id ?? '');
    },
  },
  reference: {
    sur: 'journal',
    batir: async (m) => m.noter('reference', (await referenceDe('ana')).vu),
  },
  'reference-adoptee': {
    sur: 'reference',
    async batir(m) {
      const champs = { planId: '', source: `sortie:${m.note('sortie')}`, vu: m.note('reference') };
      await m.jouer('plans.adopterMaReference', 'ana', champs);
    },
  },
  'reference-a-valider': {
    sur: 'suivi',
    async batir(m) {
      // La première s'applique aussitôt ; la seconde, plus rapide, attend l'avis du coach.
      for (const duree of ['52:00', '50:00']) {
        await m.jouer('journal.enregistrerSortie', 'ana', { ...SORTIE, duree });
        const source = `sortie:${m.neuf('sorties')}`;
        const { vu } = await referenceDe('ana');
        await m.jouer('plans.adopterMaReference', 'ana', { planId: '', source, vu });
      }
      m.noter('demandeReference', m.neuf('referencesAllure'));
    },
  },

  labo: {
    sur: 'journal',
    async batir(m) {
      await m.jouer('performance-lab.enregistrerPrevuAthlete', 'ana', { date: '2026-12-29', duree: '45:00', km: '8' });
      m.noter('prevu', m.neuf('labPrevus'));
      const essai = { protocole: '10km', contexte: 'Piste', date: '2026-12-20', km: '10', duree: '50:00' };
      await m.jouer('performance-lab.enregistrerTestAthlete', 'ana', essai);
      m.noter('test', m.neuf('labTests'));
      const comparaison = { a: m.note('sortie'), b: m.note('autreSortie'), note: 'Note fictive.' };
      await m.jouer('performance-lab.garderMaComparaison', 'ana', comparaison);
      m.noter('comparaison', m.neuf('labComparaisons'));
    },
  },
  'labo-suivi': {
    sur: 'suivi',
    async batir(m) {
      const affectationId = m.note('affectation');
      await m.jouer('journal.enregistrerSortie', 'ana', { ...SORTIE, date: '2026-12-27' });
      m.noter('sortie', m.neuf('sorties'));
      const essai = { protocole: '10km', contexte: 'Piste', date: '2026-12-27', km: '10', duree: '50:00' };
      await m.jouer('performance-lab.enregistrerTestAthlete', 'ana', essai);
      m.noter('test', m.neuf('labTests'));
      const avis = { affectationId, texte: 'Avis fictif.', date: '2026-12-29' };
      await m.jouer('performance-lab.proposerAvisCoachLab', 'coach', avis);
      m.noter('avisLabo', m.neuf('labAvis'));
      await m.jouer('performance-lab.creerMonRapport', 'ana', RAPPORT);
      m.noter('rapport', m.neuf('labRapports'));
    },
  },
  'rapport-partage': {
    sur: 'labo-suivi',
    async batir(m) {
      const champs = { rapportId: m.note('rapport'), affectationId: m.note('affectation') };
      await m.jouer('performance-lab.partagerMonRapport', 'ana', champs);
    },
  },
  repetition: {
    sur: 'objectif',
    async batir(m) {
      const champs = { ...REPETITION, objectifId: m.note('objectif'), id: '', version: '', sortieId: m.note('sortie') };
      await m.jouer('repetitions-course.noterMaRepetition', 'ana', champs);
      m.noter('repetition', m.neuf('repetitionsCourse'));
      m.noter('versionRepetition', await versionRepetition(m.note('objectif')));
    },
  },
  strategie: {
    sur: 'objectif',
    async batir(m) {
      await m.jouer('strategies-course.garderMaStrategie', 'ana', { ...STRATEGIE, objectifId: m.note('objectif') });
      m.noter('strategie', m.neuf('strategiesCourse'));
      m.noter('versionStrategie', await versionStrategie(m.note('strategie')));
    },
  },
  objectif: {
    sur: 'journal',
    async batir(m) {
      await m.jouer('objectifs.enregistrerMonObjectif', 'ana', { id: '', version: '', ...OBJECTIF });
      m.noter('objectif', m.neuf('objectifsCourse'));
      m.noter('versionObjectif', await versionObjectif(m.note('objectif')));
      await m.jouer('objectifs.enregistrerMonObjectif', 'ana', {
        id: '',
        version: '',
        ...OBJECTIF,
        date: '2026-12-20',
      });
      m.noter('objectifCouru', m.neuf('objectifsCourse'));
      m.noter('versionCouru', await versionObjectif(m.note('objectifCouru')));
    },
  },
  'objectif-abandonne': {
    sur: 'objectif',
    batir: async (m) => void (await m.jouer('objectifs.abandonnerMonObjectif', 'ana', { id: m.note('objectif') })),
  },
  'objectif-resultat': {
    sur: 'objectif',
    async batir(m) {
      const cible = { id: m.note('objectifCouru'), version: m.note('versionCouru') };
      await m.jouer('objectifs.noterMonResultat', 'ana', { ...cible, temps: '49:30', sortieId: '' });
    },
  },
  mesures: {
    async batir(m) {
      const seuils = { id: '', date: '2026-12-20', seuil1KmH: '11', seuil2KmH: '13' };
      await m.jouer('zones.enregistrerMesSeuils', 'ana', seuils);
      m.noter('mesure', m.neuf('labMesures'));
      await m.jouer('zones.enregistrerMonTest30', 'ana', { date: '2026-12-20', distanceKm: '6', conditions: '' });
      m.noter('test30', m.neuf('labTests'));
    },
  },
  equipement: {
    sur: 'journal',
    async batir(m) {
      await m.jouer('equipement.ajouterPaire', 'ana', { nom: 'Paire fictive', km: '120' });
      m.noter('paire', m.neuf('chaussures'));
    },
  },
  connexion: {
    async batir(m) {
      await m.jouer('connexions.gererConnexion', 'ana', { fournisseur: 'essai', geste: 'connecter' });
    },
  },
  reception: {
    sur: 'connexion',
    async batir(m) {
      await m.ecrire((d) =>
        d.receptions.inserer({
          id: 'reception-fictive',
          fournisseur: 'essai',
          evenementId: 'evenement-fictif',
          usagerId: 'ana',
          geste: 'activite',
          emisLe: MAINTENANT,
          contenu: {
            id: 'a-1',
            nom: 'Sortie fictive',
            sport: 'running',
            debut: '2026-12-10T07:00:00-05:00',
            fuseau: FUSEAU,
            dureeS: 1500,
            distanceM: 5000,
            deniveleM: 40,
          },
          statut: 'echec',
          raison: 'erreur',
          essais: ESSAIS_MAX,
          prochainEssaiLe: null,
          recueLe: MAINTENANT,
          traiteeLe: MAINTENANT,
        } as never),
      );
    },
  },
  quiz: {
    batir: async (m) => void (await m.jouer('academie.gererQuiz', 'ana', { ...QUIZ, geste: 'garder' })),
  },
  question: {
    async batir(m) {
      await m.jouer('intelligence.demanderCoach', 'ana', { question: 'Comment répartir mes sorties cette semaine ?' });
    },
  },

  'organisation-proposee': {
    async batir(m) {
      const champs = { nom: 'Organisation fictive', pseudo: 'test-ana' };
      await m.jouer('organisations-equipe.actionCreerOrganisation', 'equipe', champs);
      m.noter('organisation', m.neuf('organisations'));
    },
  },
  organisation: {
    sur: 'organisation-proposee',
    async batir(m) {
      const organisationId = m.note('organisation');
      await m.jouer('organisations.actionAccepterOrganisation', 'ana', { organisationId });
      await m.jouer('organisations.actionInviterOrganisation', 'ana', {
        organisationId,
        pseudo: 'test-bob',
        role: 'membre',
      });
    },
  },
  'organisation-refusee': {
    sur: 'organisation-proposee',
    async batir(m) {
      await m.jouer('organisations.actionRefuserOrganisation', 'ana', { organisationId: m.note('organisation') });
    },
  },
  'organisation-membres': {
    sur: 'organisation',
    async batir(m) {
      await m.jouer('organisations.actionAccepterOrganisation', 'bob', { organisationId: m.note('organisation') });
    },
  },

  'stage-brouillon': {
    async batir(m) {
      await m.jouer('stages-equipe.enregistrerStage', 'equipe', { stageId: '', vuLe: '', ...STAGE });
      m.noter('stage', m.neuf('stages'));
      m.noter('versionStage', String(m.ligne('stages', m.note('stage')).modifieLe));
    },
  },
  'stage-programme': {
    sur: 'stage-brouillon',
    async batir(m) {
      const stage = { stageId: m.note('stage'), vuLe: m.note('versionStage') };
      await m.jouer('stages-equipe.enregistrerJours', 'equipe', { ...stage, jours: '2', ...JOURS_DU_STAGE });
      m.noter('versionStage', String(m.ligne('stages', m.note('stage')).modifieLe));
    },
  },
  'stage-relu': {
    sur: 'stage-programme',
    async batir(m) {
      const stage = { stageId: m.note('stage'), vuLe: m.note('versionStage') };
      await m.jouer('stages-equipe.gererStage', 'equipe', { ...stage, geste: 'relire' });
      m.noter('versionStage', String(m.ligne('stages', m.note('stage')).modifieLe));
    },
  },
  'stage-publie': {
    sur: 'stage-relu',
    async batir(m) {
      const stage = { stageId: m.note('stage'), vuLe: m.note('versionStage') };
      await m.jouer('stages-equipe.gererStage', 'equipe', { ...stage, geste: 'publier' });
      m.noter('numeroStage', String(m.ligne('stages', m.note('stage')).version));
    },
  },
  'stage-interet': {
    sur: 'stage-publie',
    async batir(m) {
      const stage = { slug: 'stage-essai', stageId: m.note('stage'), version: m.note('numeroStage') };
      const accords = { accordVersion: ACCORD_INTERET.version, accord: 'on', majorite: 'on' };
      await m.jouer('stages.gererInteret', 'bob', { ...stage, ...accords, geste: 'signaler' });
    },
  },
  'stage-ferme': {
    sur: 'stage-publie',
    async batir(m) {
      const champs = { stageId: m.note('stage'), vuLe: '', geste: 'fermer', motif: 'complet' };
      await m.jouer('stages-equipe.gererStage', 'equipe', champs);
    },
  },

  'campagne-brouillon': {
    async batir(m) {
      m.heure('2026-11-25T15:00:00.000Z');
      await m.jouer('campagnes-equipe.enregistrerChallenge', 'equipe', { campagneId: '', ...CAMPAGNE });
      m.noter('campagne', m.neuf('campagnes'));
    },
  },
  campagne: {
    sur: 'campagne-brouillon',
    async batir(m) {
      m.heure('2026-11-25T15:00:00.000Z');
      const campagneId = m.note('campagne');
      await m.jouer('campagnes-equipe.gererChallenge', 'equipe', { campagneId, geste: 'publier' });
    },
  },
  'campagne-rejointe': {
    sur: 'campagne',
    async batir(m) {
      const cible = { slug: 'essai-collectif', campagneId: m.note('campagne') };
      m.heure('2026-12-01T15:00:00.000Z');
      await m.jouer('campagnes.participerAuChallenge', 'ana', { ...cible, geste: 'rejoindre' });
      m.heure('2026-12-02T15:00:00.000Z');
      await m.jouer('journal.enregistrerSortie', 'ana', { ...SORTIE, date: '2026-12-02' });
      m.noter('periode', m.premier('campagnePeriodes', { campagneId: m.note('campagne') }));
    },
  },
  marque: {
    sur: 'campagne',
    async batir(m) {
      m.heure('2026-12-01T15:00:00.000Z');
      await m.jouer('partenaires-equipe.enregistrerMarque', 'equipe', { marqueId: '', ...MARQUE });
      m.noter('marque', m.neuf('marques'));
    },
  },
  'marque-accord': {
    sur: 'marque',
    async batir(m) {
      m.heure('2026-12-01T15:00:00.000Z');
      const accord = { accordLe: '2026-12-01', accordReference: 'Dossier fictif no 1' };
      await m.jouer('partenaires-equipe.enregistrerAccord', 'equipe', { marqueId: m.note('marque'), ...accord });
    },
  },
  partenariat: {
    sur: 'marque-accord',
    async batir(m) {
      m.heure('2026-12-01T15:00:00.000Z');
      const marqueId = m.note('marque');
      const lien = { marqueId, geste: 'relier', campagneId: m.note('campagne') };
      await m.jouer('partenaires-equipe.gererMarque', 'equipe', lien);
      const partenariatId = m.neuf('partenariats');
      m.noter('partenariat', partenariatId);
      const cible = { partenariatId, marqueId };
      await m.jouer('partenaires-equipe.enregistrerPartenariat', 'equipe', { ...cible, ...PARTENARIAT });
      await m.jouer('partenaires-equipe.enregistrerLotDeMarque', 'equipe', { ...cible, lotId: '', ...LOT });
      m.noter('lot', m.neuf('lots'));
      await m.jouer('partenaires-equipe.enregistrerCodeDeMarque', 'equipe', { ...cible, avantageId: '', ...CODE });
      m.noter('avantage', m.neuf('avantages'));
      const acces = { marqueId, geste: 'ouvrir-acces', pseudo: 'test-marque' };
      await m.jouer('partenaires-equipe.gererMarque', 'equipe', acces);
    },
  },
  'partenariat-approuve': {
    sur: 'partenariat',
    async batir(m) {
      m.heure('2026-12-01T15:00:00.000Z');
      const cible = { marqueId: m.note('marque'), id: m.note('partenariat') };
      await m.jouer('partenaires-equipe.gererMarque', 'equipe', { ...cible, geste: 'approuver' });
      const code = { marqueId: m.note('marque'), geste: 'confirmer', type: 'avantage', id: m.note('avantage') };
      await m.jouer('partenaires-equipe.gererMarque', 'equipe', code);
      const challenge = { slug: 'essai-collectif', campagneId: m.note('campagne') };
      await m.jouer('campagnes.participerAuChallenge', 'ana', { ...challenge, geste: 'rejoindre' });
    },
  },
  'disponibilite-confirmee': {
    sur: 'partenariat',
    async batir(m) {
      const cible = { marqueId: m.note('marque'), id: m.note('avantage'), type: 'avantage' };
      await m.jouer('partenaires-equipe.gererMarque', 'equipe', { ...cible, geste: 'confirmer' });
    },
  },
  demande: {
    async batir(m) {
      await m.jouer('partenaires.demanderPartenariat', null, DEMANDE);
      m.noter('demande', m.neuf('demandesPartenariat'));
    },
  },
  concours: {
    sur: 'partenariat-approuve',
    async batir(m) {
      const cible = { slug: 'essai-collectif', campagneId: m.note('campagne') };
      m.heure('2026-12-01T16:00:00.000Z');
      for (const qui of ['bob', 'cara', 'dan']) {
        await m.jouer('campagnes.participerAuChallenge', qui, { ...cible, geste: 'rejoindre' });
      }
      m.heure('2026-12-02T15:00:00.000Z');
      for (const qui of ['ana', 'bob', 'cara', 'dan']) {
        await m.jouer('journal.enregistrerSortie', qui, { ...SORTIE, date: '2026-12-02' });
      }
      m.heure(APRES_CHALLENGE);
      await cloreSemainesEchues({ stockage: m.stockage, maintenant: new Date(APRES_CHALLENGE) });
      const regles = { exclusion: 'une-fois', semainesFinal: '1', delaiReponseJours: '14' };
      await m.jouer('concours-equipe.enregistrerReglesConcours', 'equipe', { campagneId: cible.campagneId, ...regles });
    },
  },
  tirage: {
    sur: 'concours',
    async batir(m) {
      m.heure(APRES_CHALLENGE);
      const champs = { campagneId: m.note('campagne'), geste: 'simuler', semaine: '1' };
      await m.jouer('concours-equipe.gererConcours', 'equipe', champs);
      m.noter('tirage', m.neuf('tirages'));
    },
  },
  validations: {
    sur: 'concours',
    async batir(m) {
      m.heure(APRES_CHALLENGE);
      const campagneId = m.note('campagne');
      for (const type of VALIDATIONS_CONCOURS) {
        const champs = { campagneId, type, reference: 'Avis fictif no 1' };
        await m.jouer('concours-equipe.enregistrerValidation', 'equipe', champs);
      }
    },
  },

  liens: {
    async batir(m) {
      const inserer = (type: Parameters<typeof jeton>[0], usagerId: string, courrielARetablir: string | null) =>
        m.ecrire((d) =>
          d.jetons.inserer({
            empreinte: empreinteJeton(jeton(type)),
            type,
            usagerId,
            creeLe: MAINTENANT,
            expireLe: TOUJOURS,
            utiliseLe: null,
            courrielARetablir,
          }),
        );
      await inserer('verification', COMPTE_NEUF, null);
      await inserer('reinitialisation', 'ana', null);
      await inserer('retablissement-adresse', 'bob', 'bob-avant@example.test');
      await m.ecrire((d) => d.usagers.definirCourrielEnAttente('cara', 'cara-apres@example.test', MAINTENANT as never));
      await inserer('changement-adresse', 'cara', null);
    },
  },
  'facteur-prepare': {
    async batir(m) {
      const { enrolement } = await m.jouer('second-facteur.preparerMonSecondFacteur', 'ana', { actuel: MOT_DE_PASSE });
      m.noter('codeAna', codeCourant(enrolement?.secret ?? '', new Date(MAINTENANT)));
    },
  },
  'facteur-actif': {
    async batir(m) {
      const avant = '2026-12-28T14:40:00.000Z';
      m.heure(avant);
      const { enrolement } = await m.jouer('second-facteur.preparerMonSecondFacteur', 'bob', { actuel: MOT_DE_PASSE });
      const secret = enrolement?.secret ?? '';
      await m.jouer('second-facteur.activerMonSecondFacteur', 'bob', { code: codeCourant(secret, new Date(avant)) });
      m.noter('codeBob', codeCourant(secret, new Date(MAINTENANT)));
      // L'activation ferme les sessions ouvertes : celle du scénario est rouverte.
      await m.ouvrirSession('bob');
      await m.ecrire((d) =>
        d.jetons.inserer({
          empreinte: empreinteJeton('defi-fictif'),
          type: 'second-facteur',
          usagerId: 'bob',
          creeLe: MAINTENANT,
          expireLe: TOUJOURS,
          utiliseLe: null,
          courrielARetablir: null,
        }),
      );
    },
  },
  abonnement: {
    batir: (m) =>
      m.ecrire((d) =>
        d.abonnements.enregistrer({
          usagerId: 'bob',
          statut: 'resilie',
          clientStripe: 'cus_fictif',
          abonnementStripe: null,
          misAJourLe: MAINTENANT,
          evenementLe: null,
        } as never),
      ),
  },
  'avis-incident': {
    async batir(m) {
      await m.jouer('avis-incident.preparerAvisEquipe', 'equipe', AVIS_INCIDENT);
      m.noter('avis', m.neuf('avisIncidents'));
    },
  },
};

type Partiel = Omit<Scenario, 'action'>;
const cas = (action: string, ...variantes: Partiel[]): Scenario[] =>
  variantes.map((variante) => ({ action, ...variante }));
const deLEquipe = (action: string, ...variantes: Omit<Partiel, 'qui' | 'equipe'>[]): Scenario[] =>
  cas(action, ...variantes.map((variante) => ({ ...variante, qui: 'equipe', equipe: true as const })));

const club = (note: (nom: string) => string) => ({ clubId: note('club'), slug: note('slug') });
const suivi = (note: (nom: string) => string) => ({ affectationId: note('affectation') });

const ACCORD_EN_VIGUEUR = {
  fr: /considérez que votre accord est encore en vigueur/u,
  en: /consider your consent still in force/u,
};
const ACCES_OUVERT = {
  fr: /considérez que l’accès est encore ouvert/u,
  en: /consider the access still open/u,
};

export const SCENARIOS: readonly Scenario[] = [
  // Compte, connexion et second facteur.
  ...cas('compte.inscrire', {
    qui: null,
    champs: () => ({
      pseudo: 'test-neuf',
      courriel: 'neuf@example.test',
      motDePasse: MOT_DE_PASSE,
      pays: 'CA-QC',
      naissance: '1990-05-04',
      politique: 'on',
      suite: '',
    }),
    garde: ['pseudo', 'courriel', 'pays', 'naissance', 'politique'],
    secrets: ['motDePasse'],
  }),
  ...cas(
    'compte.seConnecter',
    {
      cas: 'mot de passe',
      qui: null,
      champs: () => ({ courriel: 'ana@example.test', motDePasse: MOT_DE_PASSE, suite: '' }),
      garde: ['courriel'],
      secrets: ['motDePasse'],
      reponse: 'connexion',
    },
    {
      cas: 'mot de passe, puis code attendu',
      monde: 'facteur-actif',
      qui: null,
      champs: () => ({ courriel: 'bob@example.test', motDePasse: MOT_DE_PASSE, suite: '' }),
      garde: ['courriel'],
      secrets: ['motDePasse'],
      reponse: 'connexion',
    },
    {
      cas: 'code',
      monde: 'facteur-actif',
      qui: null,
      defi: 'defi-fictif',
      champs: (note) => ({ courriel: 'bob@example.test', motDePasse: '', code: note('codeBob'), suite: '' }),
      garde: ['courriel'],
      secrets: ['code'],
      reponse: 'connexion',
    },
  ),
  ...cas('compte.seDeconnecter', { qui: 'ana', reponse: 'deconnexion' }),
  ...cas('compte.sauverProfil', {
    qui: 'ana',
    champs: () => ({ prenom: 'Ana', pseudo: 'test-ana-bis', biographie: 'Biographie fictive.', profilPublic: 'on' }),
    garde: ['prenom', 'pseudo', 'biographie', 'profilPublic'],
  }),
  ...cas('compte.accepterNouvellePolitique', {
    qui: COMPTE_ANCIEN,
    champs: () => ({ version: POLITIQUE_VERSION, politique: 'on', suite: '' }),
    garde: ['politique'],
  }),
  ...cas('compte.supprimerMonCompte', {
    qui: 'ana',
    champs: () => ({ confirmation: 'SUPPRIMER' }),
    enAnglais: { confirmation: 'DELETE' },
    garde: ['confirmation'],
    doute: {
      fr: /si le compte s’ouvre encore, il n’est pas supprimé/u,
      en: /if the account still opens, it is not deleted/u,
    },
  }),
  ...cas('second-facteur.preparerMonSecondFacteur', {
    qui: 'ana',
    champs: () => ({ actuel: MOT_DE_PASSE }),
    secrets: ['actuel'],
  }),
  ...cas('second-facteur.activerMonSecondFacteur', {
    monde: 'facteur-prepare',
    qui: 'ana',
    champs: (note) => ({ code: note('codeAna') }),
    secrets: ['code'],
  }),
  ...cas('second-facteur.retirerMonSecondFacteur', {
    monde: 'facteur-actif',
    qui: 'bob',
    champs: (note) => ({ actuel: MOT_DE_PASSE, code: note('codeBob') }),
    secrets: ['actuel', 'code'],
    doute: { fr: /Gardez votre application et vos codes/u, en: /Keep your app and your recovery codes/u },
  }),

  // Sécurité.
  ...cas('securite.demanderLienReinitialisation', {
    qui: null,
    champs: () => ({ courriel: 'ana@example.test' }),
    garde: ['courriel'],
  }),
  ...cas('securite.reinitialiser', {
    monde: 'liens',
    qui: null,
    champs: () => ({
      jeton: jeton('reinitialisation'),
      motDePasse: AUTRE_MOT_DE_PASSE,
      confirmation: AUTRE_MOT_DE_PASSE,
    }),
    secrets: ['jeton', 'motDePasse', 'confirmation'],
  }),
  ...cas('securite.changerMonMotDePasse', {
    qui: 'ana',
    champs: () => ({ actuel: MOT_DE_PASSE, motDePasse: AUTRE_MOT_DE_PASSE, confirmation: AUTRE_MOT_DE_PASSE }),
    secrets: ['actuel', 'motDePasse', 'confirmation'],
  }),
  ...cas('securite.confirmerMonAdresse', {
    monde: 'liens',
    qui: null,
    champs: () => ({ jeton: jeton('verification') }),
    secrets: ['jeton'],
  }),
  ...cas('securite.renvoyerMaConfirmation', { qui: COMPTE_NEUF }),
  ...cas('securite.demanderMonChangementAdresse', {
    qui: 'ana',
    champs: () => ({ nouvelle: 'ana-apres@example.test', motDePasse: MOT_DE_PASSE }),
    garde: ['nouvelle'],
    secrets: ['motDePasse'],
  }),
  ...cas('securite.annulerMonChangementAdresse', { monde: 'liens', qui: 'cara' }),
  ...cas('securite.confirmerMaNouvelleAdresse', {
    monde: 'liens',
    qui: null,
    champs: () => ({ jeton: jeton('changement-adresse') }),
    secrets: ['jeton'],
  }),
  ...cas('securite.retablirMonAncienneAdresse', {
    monde: 'liens',
    qui: null,
    champs: () => ({
      jeton: jeton('retablissement-adresse'),
      motDePasse: AUTRE_MOT_DE_PASSE,
      confirmation: AUTRE_MOT_DE_PASSE,
    }),
    secrets: ['jeton', 'motDePasse', 'confirmation'],
  }),
  ...cas('securite.choisirLangueCourriels', { qui: 'ana', champs: () => ({ langue: 'en' }), garde: ['langue'] }),

  // Accords.
  ...cas('consentements.donnerAccordSante', { qui: 'ana', champs: () => ({ accord: 'on' }), garde: ['accord'] }),
  ...cas('consentements.retirerAccordSante', { monde: 'accords', qui: 'ana', doute: ACCORD_EN_VIGUEUR }),
  ...cas('consentements.donnerAccordRecuperation', { qui: 'ana', champs: () => ({ accord: 'on' }), garde: ['accord'] }),
  ...cas('consentements.retirerAccordRecuperation', { monde: 'accords', qui: 'ana', doute: ACCORD_EN_VIGUEUR }),

  // Coaching, messages et pilotage.
  ...deLEquipe('coaching.accorderRole', { champs: () => ({ pseudo: 'test-coach' }), garde: ['pseudo'] }),
  ...deLEquipe('coaching.retirerRoleCoachAction', { monde: 'suivi', champs: () => ({ coachId: 'coach' }) }),
  ...deLEquipe('coaching.proposerAffectationEquipe', {
    monde: 'role-coach',
    champs: () => ({ coachPseudo: 'test-coach', athletePseudo: 'test-ana' }),
    garde: ['coachPseudo', 'athletePseudo'],
  }),
  ...deLEquipe('coaching.terminerAffectationEquipe', { monde: 'suivi', champs: suivi }),
  ...cas(
    'coaching.repondreProposition',
    {
      cas: 'accepter',
      monde: 'proposition',
      qui: 'ana',
      champs: (note) => ({ ...suivi(note), reponse: 'accepter', avertissement: 'on' }),
      garde: ['avertissement'],
    },
    {
      cas: 'refuser',
      monde: 'proposition',
      qui: 'ana',
      champs: (note) => ({ ...suivi(note), reponse: 'refuser' }),
    },
  ),
  ...cas('coaching.definirPartages', {
    monde: 'suivi',
    qui: 'ana',
    champs: (note) => ({ ...suivi(note), journal: 'on', sommeil: 'on' }),
    garde: ['journal', 'sommeil'],
  }),
  ...cas('coaching.terminerMonSuivi', { monde: 'suivi', qui: 'ana', champs: suivi }),
  ...cas(
    'coaching.enregistrerProgrammeCoach',
    {
      cas: 'nouveau',
      monde: 'suivi',
      qui: 'coach',
      champs: (note) => ({ ...suivi(note), programmeId: '', titre: 'Titre fictif', contenu: 'Contenu fictif.' }),
      garde: ['titre', 'contenu'],
    },
    {
      cas: 'modifié',
      monde: 'programme',
      qui: 'coach',
      champs: (note) => ({
        ...suivi(note),
        programmeId: note('programme'),
        titre: 'Autre titre',
        contenu: 'Autre contenu.',
        versionLue: note('versionProgramme'),
      }),
      garde: ['titre', 'contenu'],
    },
  ),
  ...cas('coaching.changerStatutProgrammeCoach', {
    monde: 'programme',
    qui: 'coach',
    champs: (note) => ({
      ...suivi(note),
      programmeId: note('programme'),
      statut: 'publie',
      versionLue: note('versionProgramme'),
    }),
  }),
  ...cas(
    'messages.posterMessage',
    {
      cas: 'athlète',
      monde: 'suivi',
      qui: 'ana',
      champs: () => ({ correspondant: 'coach', texte: 'Message fictif.' }),
      garde: ['texte'],
    },
    {
      cas: 'équipe',
      monde: 'suivi',
      qui: 'equipe',
      equipe: true,
      champs: () => ({ correspondant: '', athlete: 'ana', coach: 'coach', texte: 'Message fictif.' }),
      garde: ['texte'],
    },
  ),
  ...cas('pilotage.enregistrerPreference', {
    qui: 'ana',
    champs: () => ({ actif: 'on', delai: '7' }),
    garde: ['actif', 'delai'],
  }),
  ...cas('pilotage.voirRappel', { monde: 'rappel', qui: 'ana', champs: () => ({ rappelId: 'rappel-fictif' }) }),
  ...cas(
    'pilotage.deciderAlerteCoach',
    {
      cas: 'validée',
      monde: 'alerte',
      qui: 'coach',
      champs: () => ({ alerteId: 'alerte-fictive', decision: 'validee' }),
    },
    {
      cas: 'ignorée',
      monde: 'alerte',
      qui: 'coach',
      champs: () => ({ alerteId: 'alerte-fictive', decision: 'ignoree', note: 'Hors sujet' }),
      garde: ['note'],
    },
  ),

  // Communauté et modération.
  ...cas('communaute.basculerBravo', {
    monde: 'partage',
    qui: 'bob',
    champs: (note) => ({ sortieId: note('sortie') }),
  }),
  ...cas('communaute.commenterSortie', {
    monde: 'partage',
    qui: 'bob',
    champs: (note) => ({ sortieId: note('sortie'), texte: 'Autre commentaire fictif.' }),
    garde: ['texte'],
  }),
  ...cas('communaute.supprimerCommentaire', {
    monde: 'partage',
    qui: 'bob',
    champs: (note) => ({ sortieId: note('sortie'), commentaireId: note('commentaire') }),
  }),
  ...cas('communaute.signalerContenu', {
    monde: 'partage',
    qui: 'bob',
    champs: (note) => ({
      cibleType: 'sortie',
      cibleId: note('sortie'),
      sortieId: '',
      motif: 'spam',
      precision: 'Précision fictive.',
    }),
    garde: ['motif', 'precision'],
  }),
  ...cas('communaute.bloquerMembre', { qui: 'bob', champs: () => ({ cibleId: 'ana' }) }),
  ...cas('communaute.debloquerMembre', {
    monde: 'blocage',
    qui: 'bob',
    champs: () => ({ cibleId: 'ana', retour: '/mon-espace/profil' }),
  }),
  ...cas('commentaires-suspendus.remettreCommentairesSuspendus', { monde: 'suspendus', qui: 'bob' }),
  ...cas('commentaires-suspendus.effacerCommentairesSuspendus', { monde: 'suspendus', qui: 'bob' }),
  ...cas('moderation.contesterUneDecision', {
    monde: 'decision',
    qui: 'ana',
    champs: (note) => ({ decisionId: note('decision'), texte: CONTESTATION }),
    garde: ['texte'],
  }),

  // Clubs, sorties de club, challenges et rendez-vous.
  ...cas('clubs.actionCreerClub', { qui: 'ana', champs: () => CLUB, garde: nomsDe(CLUB) }),
  ...cas('clubs.actionModifierClub', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...CLUB, ...club(note), nom: 'Autre nom fictif' }),
    garde: nomsDe(CLUB),
  }),
  ...cas('clubs.actionSupprimerClub', { monde: 'club', qui: 'ana', champs: (note) => ({ clubId: note('club') }) }),
  ...cas(
    'clubs.actionClub',
    { cas: 'rejoindre', monde: 'club', qui: 'cara', champs: (note) => ({ ...club(note), geste: 'rejoindre' }) },
    { cas: 'quitter', monde: 'club', qui: 'bob', champs: (note) => ({ ...club(note), geste: 'quitter' }) },
  ),
  ...cas('clubs.actionEcouterClub', {
    monde: 'club-ecoute',
    qui: 'bob',
    champs: (note) => ({ ...club(note), avis: 'non' }),
  }),
  ...cas('clubs.actionChangerRole', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...club(note), usagerId: 'bob', role: 'animateur' }),
    garde: ['role'],
  }),
  ...cas('clubs.actionRetirerMembre', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...club(note), usagerId: 'bob' }),
  }),
  ...cas('clubs.actionLeverExclusion', {
    monde: 'club-exclusion',
    qui: 'ana',
    champs: (note) => ({ ...club(note), usagerId: 'bob' }),
  }),
  ...cas('clubs.actionCreerInvitation', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...club(note), jours: '7', places: '10' }),
    garde: ['jours', 'places'],
  }),
  ...cas('clubs.actionRetirerInvitation', {
    monde: 'club-invitation',
    qui: 'ana',
    champs: (note) => ({ id: note('invitation'), slug: note('slug') }),
  }),
  ...cas('clubs.actionAccepterInvitation', {
    monde: 'club-invitation',
    qui: 'cara',
    champs: (note) => ({ jeton: note('jetonClub') }),
    secrets: ['jeton'],
  }),
  ...cas('clubs.actionPublier', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...club(note), texte: 'Autre nouvelle fictive.' }),
    garde: ['texte'],
  }),
  ...cas('clubs.actionSupprimerPublication', {
    monde: 'club-ecoute',
    qui: 'ana',
    champs: (note) => ({ id: note('publication'), slug: note('slug') }),
  }),
  ...cas('sorties-club.actionProposerSortie', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...club(note), ...SORTIE_CLUB }),
    garde: nomsDe(SORTIE_CLUB),
  }),
  ...cas('sorties-club.actionModifierSortie', {
    monde: 'sortie-club',
    qui: 'ana',
    champs: (note) => ({ evenementId: note('sortieClub'), ...SORTIE_CLUB, titre: 'Autre titre' }),
    garde: nomsDe(SORTIE_CLUB),
  }),
  ...cas('sorties-club.actionAnnulerSortie', {
    monde: 'sortie-club',
    qui: 'ana',
    champs: (note) => ({ evenementId: note('sortieClub') }),
  }),
  ...cas('sorties-club.actionRepondreSortie', {
    monde: 'sortie-club',
    qui: 'bob',
    champs: (note) => ({ evenementId: note('sortieClub'), reponse: 'oui' }),
  }),
  ...cas('sorties-club.actionSupprimerSortie', {
    monde: 'sortie-annulee',
    qui: 'ana',
    champs: (note) => ({ evenementId: note('sortieClub') }),
  }),
  ...cas('social.actionCreerChallenge', {
    monde: 'club',
    qui: 'ana',
    champs: (note) => ({ ...CHALLENGE, clubId: note('club') }),
    garde: [...nomsDe(CHALLENGE), 'clubId'],
  }),
  ...cas(
    'social.actionChallenge',
    {
      cas: 'rejoindre',
      monde: 'challenge',
      qui: 'bob',
      champs: (note) => ({ challengeId: note('challenge'), geste: 'rejoindre' }),
    },
    {
      cas: 'quitter',
      monde: 'challenge-rejoint',
      qui: 'bob',
      champs: (note) => ({ challengeId: note('challenge'), geste: 'quitter' }),
    },
  ),
  ...cas('social.actionModifierChallenge', {
    monde: 'challenge',
    qui: 'ana',
    champs: (note) => ({ challengeId: note('challenge'), ...CHALLENGE, titre: 'Autre titre' }),
    garde: nomsDe(CHALLENGE),
  }),
  ...cas('social.actionSupprimerChallenge', {
    monde: 'challenge',
    qui: 'ana',
    champs: (note) => ({ challengeId: note('challenge') }),
  }),
  ...cas('social.actionCreerEvenement', { qui: 'ana', champs: () => EVENEMENT, garde: nomsDe(EVENEMENT) }),
  ...cas(
    'social.actionEvenement',
    {
      cas: 'rejoindre',
      monde: 'evenement',
      qui: 'bob',
      champs: (note) => ({ evenementId: note('evenement'), geste: 'rejoindre' }),
    },
    {
      cas: 'quitter',
      monde: 'evenement-rejoint',
      qui: 'bob',
      champs: (note) => ({ evenementId: note('evenement'), geste: 'quitter' }),
    },
  ),
  ...cas('social.actionModifierEvenement', {
    monde: 'evenement',
    qui: 'ana',
    champs: (note) => ({ evenementId: note('evenement'), ...EVENEMENT, titre: 'Autre titre' }),
    garde: nomsDe(EVENEMENT),
  }),
  ...cas('social.actionSupprimerEvenement', {
    monde: 'evenement',
    qui: 'ana',
    champs: (note) => ({ evenementId: note('evenement') }),
  }),
  ...cas(
    'campagnes.participerAuChallenge',
    {
      cas: 'rejoindre',
      monde: 'campagne',
      qui: 'ana',
      champs: (note) => ({ slug: 'essai-collectif', campagneId: note('campagne'), geste: 'rejoindre' }),
    },
    {
      cas: 'quitter',
      monde: 'campagne-rejointe',
      qui: 'ana',
      champs: (note) => ({ slug: 'essai-collectif', campagneId: note('campagne'), geste: 'quitter' }),
    },
  ),

  // Zones, équipement, connexions, assistant, académie, avis et abonnement.
  ...cas(
    'zones.enregistrerMesSeuils',
    {
      cas: 'nouvelle mesure',
      qui: 'ana',
      champs: () => ({ id: '', date: '2026-12-20', seuil1KmH: '11', seuil2KmH: '13' }),
      garde: ['date', 'seuil1KmH', 'seuil2KmH'],
    },
    {
      cas: 'mesure corrigée',
      monde: 'mesures',
      qui: 'ana',
      champs: (note) => ({ id: note('mesure'), date: '2026-12-20', seuil1KmH: '11,5', seuil2KmH: '13,5' }),
      garde: ['date', 'seuil1KmH', 'seuil2KmH'],
    },
  ),
  ...cas('zones.supprimerMaMesure', { monde: 'mesures', qui: 'ana', champs: (note) => ({ id: note('mesure') }) }),
  ...cas('zones.enregistrerMonTest30', {
    qui: 'ana',
    champs: () => ({ date: '2026-12-20', distanceKm: '6', conditions: 'Piste fictive' }),
    garde: ['date', 'distanceKm', 'conditions'],
  }),
  ...cas('zones.enregistrerMesEssais', {
    qui: 'ana',
    champs: () => ({
      date: '2026-12-20',
      conditions: 'Piste fictive',
      distance1: '800',
      duree1: '3:00',
      distance2: '2000',
      duree2: '8:20',
      distance3: '3000',
      duree3: '13:00',
    }),
    garde: ['date', 'conditions', 'distance1', 'duree1', 'distance2', 'duree2', 'distance3', 'duree3'],
  }),
  ...cas('zones.supprimerMonTest', { monde: 'mesures', qui: 'ana', champs: (note) => ({ id: note('test30') }) }),
  ...cas('equipement.ajouterPaire', {
    qui: 'ana',
    champs: () => ({ nom: 'Paire fictive', km: '120' }),
    garde: ['nom', 'km'],
  }),
  ...cas('equipement.attribuerPaire', {
    monde: 'equipement',
    qui: 'ana',
    champs: (note) => ({ paire: note('paire'), sorties: [note('sortie'), note('autreSortie')] }),
    garde: ['paire', 'sorties'],
  }),
  ...cas('equipement.definirPaireDeSortie', {
    monde: 'equipement',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie'), paire: note('paire') }),
    garde: ['paire'],
  }),
  ...cas('equipement.rangerPaire', {
    monde: 'equipement',
    qui: 'ana',
    champs: (note) => ({ id: note('paire'), ranger: 'oui' }),
  }),
  ...cas('equipement.supprimerPaire', { monde: 'equipement', qui: 'ana', champs: (note) => ({ id: note('paire') }) }),
  ...cas(
    'connexions.gererConnexion',
    { cas: 'connecter', qui: 'ana', champs: () => ({ fournisseur: 'essai', geste: 'connecter' }) },
    {
      cas: 'retirer',
      monde: 'connexion',
      qui: 'ana',
      champs: () => ({ fournisseur: 'essai', geste: 'retirer', avecSorties: 'on' }),
      garde: ['avecSorties'],
      doute: ACCES_OUVERT,
    },
  ),
  ...deLEquipe(
    'connexions.deciderReception',
    {
      cas: 'abandonner',
      monde: 'reception',
      champs: () => ({ receptionId: 'reception-fictive', geste: 'abandonner' }),
    },
    {
      cas: 'relancer',
      monde: 'reception',
      champs: () => ({ receptionId: 'reception-fictive', geste: 'relancer' }),
      suites: 1,
    },
  ),
  ...cas('intelligence.demanderCoach', {
    qui: 'ana',
    champs: () => ({ question: 'Comment répartir mes sorties cette semaine ?' }),
    garde: ['question'],
  }),
  ...cas('intelligence.supprimerMemoireCoach', { monde: 'question', qui: 'ana' }),
  ...cas('academie.marquerModuleLu', {
    monde: 'profil',
    qui: 'ana',
    champs: () => ({ module: 'lire-leffort' }),
  }),
  ...cas(
    'academie.gererQuiz',
    { cas: 'garder', qui: 'ana', champs: () => ({ ...QUIZ, geste: 'garder' }), garde: REPONSES_QUIZ },
    { cas: 'envoyer', qui: 'ana', champs: () => ({ ...QUIZ, geste: 'envoyer' }), garde: REPONSES_QUIZ },
    {
      cas: 'effacer',
      monde: 'quiz',
      qui: 'ana',
      champs: () => ({ module: 'lire-leffort', geste: 'effacer' }),
    },
  ),
  ...cas('avis.actionMarquerAvisLus', { monde: 'club-ecoute', qui: 'bob' }),
  ...cas('avis.actionReglagesAvis', { qui: 'bob', champs: () => REGLAGES_AVIS, garde: nomsDe(REGLAGES_AVIS) }),
  ...cas('abonnement.commencerAbonnement', { qui: 'ana', lecture: true }),
  ...cas('abonnement.ouvrirPortail', { monde: 'abonnement', qui: 'bob', lecture: true }),

  // Journal, premiers pas et récupération.
  ...cas(
    'journal.enregistrerSortie',
    { cas: 'nouvelle', qui: 'ana', champs: () => SORTIE, garde: nomsDe(SORTIE) },
    {
      cas: 'modifiée',
      monde: 'journal',
      qui: 'ana',
      champs: (note) => ({ ...SORTIE, sortieId: note('sortie'), titre: 'Autre titre' }),
      garde: nomsDe(SORTIE),
    },
  ),
  ...cas('journal.enregistrerImport', { qui: 'ana', champs: () => SORTIE, garde: nomsDe(SORTIE) }),
  ...cas('journal.enregistrerSuivi', {
    qui: 'ana',
    champs: () => ({ ...SORTIE, distanceMesureeM: '10000' }),
    garde: nomsDe(SORTIE),
  }),
  ...cas('journal.direSortieDistincte', {
    monde: 'journal',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie'), distincte: 'oui' }),
  }),
  ...cas('journal.supprimerTraceSortie', {
    monde: 'trace',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie') }),
  }),
  ...cas('journal.supprimerMaSortie', {
    monde: 'journal',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie') }),
  }),
  ...cas('journal.changerPartage', {
    monde: 'journal',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie'), partage: 'membres', consentement: 'on' }),
    garde: ['partage', 'consentement'],
  }),
  ...cas('onboarding.enregistrerProfilCoureur', { qui: 'ana', champs: () => PROFIL, garde: nomsDe(PROFIL) }),
  ...cas('recuperation.enregistrerBilan', {
    monde: 'accords',
    qui: 'ana',
    champs: () => ({ fatigue: '3', qualite: '4', sommeil: '7 h 30', note: 'Note fictive.' }),
    garde: ['fatigue', 'qualite', 'sommeil', 'note'],
  }),

  // Objectifs.
  ...cas(
    'objectifs.enregistrerMonObjectif',
    {
      cas: 'nouveau',
      qui: 'ana',
      champs: () => ({ id: '', version: '', ...OBJECTIF }),
      garde: nomsDe(OBJECTIF),
    },
    {
      cas: 'modifié',
      monde: 'objectif',
      qui: 'ana',
      champs: (note) => ({ id: note('objectif'), version: note('versionObjectif'), ...OBJECTIF, note: 'Autre note.' }),
      garde: nomsDe(OBJECTIF),
    },
  ),
  ...cas('objectifs.noterMonResultat', {
    monde: 'objectif',
    qui: 'ana',
    champs: (note) => ({
      id: note('objectifCouru'),
      version: note('versionCouru'),
      temps: '49:30',
      sortieId: note('sortie'),
    }),
    garde: ['temps', 'sortieId'],
  }),
  ...cas('objectifs.relierMaSortie', {
    monde: 'objectif',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie'), id: note('objectifCouru'), version: note('versionCouru') }),
  }),
  ...cas('objectifs.abandonnerMonObjectif', {
    monde: 'objectif',
    qui: 'ana',
    champs: (note) => ({ id: note('objectif') }),
  }),
  ...cas('objectifs.reprendreMonObjectif', {
    monde: 'objectif-abandonne',
    qui: 'ana',
    champs: (note) => ({ id: note('objectif') }),
  }),
  ...cas('objectifs.retirerMonResultat', {
    monde: 'objectif-resultat',
    qui: 'ana',
    champs: (note) => ({ id: note('objectifCouru') }),
  }),
  ...cas('objectifs.supprimerMonObjectif', {
    monde: 'objectif',
    qui: 'ana',
    champs: (note) => ({ id: note('objectif') }),
  }),

  // Plans et allures.
  ...cas('plans.enregistrerPlan', { qui: 'ana', champs: () => PLAN, garde: nomsDe(PLAN) }),
  ...cas('plans.modifierMonPlan', {
    monde: 'plan',
    qui: 'ana',
    champs: (note) => ({ planId: note('plan'), ...PLAN, semaines: '10', validationAthlete: 'oui' }),
    // La confirmation n'est pas rendue : elle se donne de nouveau (ux-panne-plan-objectif.test.ts).
    garde: nomsDe(PLAN),
  }),
  ...cas('plans.dupliquerMonPlan', { monde: 'plan', qui: 'ana', champs: (note) => ({ planId: note('plan') }) }),
  ...cas('plans.placerMonPlan', {
    monde: 'plan',
    qui: 'ana',
    // La date part d'un champ caché : elle est déjà dans l'adresse de la page.
    champs: (note) => ({ planId: note('plan'), debut: '2026-12-28' }),
  }),
  ...cas('plans.ajouterSeanceAuPlan', {
    monde: 'plan',
    qui: 'ana',
    champs: (note) => ({ planId: note('plan'), ...SEANCE }),
    garde: nomsDe(SEANCE),
  }),
  ...cas('plans.comparerSeance', {
    monde: 'seance',
    qui: 'ana',
    champs: (note) => ({ planId: note('plan'), index: '0', temps: '1:36, 1:36, 1:37, 1:38' }),
    garde: ['temps'],
    lecture: true,
  }),
  ...cas('plans.deciderProposition', {
    monde: 'allure-proposee',
    qui: 'ana',
    champs: (note) => ({ planId: note('plan'), decision: 'accepter', vu: note('repere') }),
  }),
  ...cas('plans.revenirAuxAllures', {
    monde: 'allure-ajustee',
    qui: 'ana',
    champs: (note) => ({ planId: note('plan'), ajustementId: note('ajustement'), vu: note('repere') }),
  }),
  ...cas('plans.proposerEcartCoach', {
    monde: 'plan-suivi',
    qui: 'coach',
    champs: (note) => ({
      ...suivi(note),
      planId: note('plan'),
      deltaSecKm: '5',
      raison: 'Raison fictive.',
      [`vu:${note('plan')}`]: note('repere'),
    }),
    garde: ['planId', 'deltaSecKm', 'raison'],
  }),
  ...cas('plans.adopterMaReference', {
    monde: 'reference',
    qui: 'ana',
    champs: (note) => ({ planId: '', source: `sortie:${note('sortie')}`, vu: note('reference') }),
    garde: ['source'],
  }),
  ...cas('plans.effacerMesReferences', { monde: 'reference-adoptee', qui: 'ana', champs: () => ({ planId: '' }) }),
  ...cas('plans.repondreReference', {
    monde: 'reference-a-valider',
    qui: 'coach',
    champs: (note) => ({ ...suivi(note), referenceId: note('demandeReference'), decision: 'accepter' }),
  }),
  ...cas('plans.supprimerMonPlan', { monde: 'plan', qui: 'ana', champs: (note) => ({ planId: note('plan') }) }),

  // Laboratoire et stratégies de course.
  ...cas('performance-lab.enregistrerPrevuAthlete', {
    qui: 'ana',
    champs: () => ({ date: '2026-12-29', duree: '45:00', km: '8' }),
    garde: ['date', 'duree', 'km'],
  }),
  ...cas('performance-lab.enregistrerCourseAthlete', {
    qui: 'ana',
    champs: () => ({ date: '2027-03-14', distance: '10000', objectif: '48:00', resultat: '' }),
    garde: ['date', 'distance', 'objectif', 'resultat'],
  }),
  ...cas('performance-lab.enregistrerTestAthlete', {
    qui: 'ana',
    champs: () => ({ protocole: '10km', contexte: 'Piste', date: '2026-12-20', km: '10', duree: '50:00' }),
    garde: ['protocole', 'contexte', 'date', 'km', 'duree'],
  }),
  ...cas(
    'performance-lab.retirerSaisieAthlete',
    { cas: 'prévu', monde: 'labo', qui: 'ana', champs: (note) => ({ type: 'prevu', id: note('prevu') }) },
    { cas: 'test', monde: 'labo', qui: 'ana', champs: (note) => ({ type: 'test', id: note('test') }) },
  ),
  ...cas('performance-lab.enregistrerSelectionAthlete', {
    monde: 'labo-suivi',
    qui: 'ana',
    champs: (note) => ({ ...suivi(note), sortieId: [note('sortie')] }),
    garde: ['sortieId'],
  }),
  ...cas('performance-lab.proposerAvisCoachLab', {
    monde: 'suivi',
    qui: 'coach',
    champs: (note) => ({ ...suivi(note), texte: 'Avis fictif.', date: '2026-12-29' }),
    garde: ['texte', 'date'],
  }),
  ...cas('performance-lab.validerTestCoachLab', {
    monde: 'labo-suivi',
    qui: 'coach',
    champs: (note) => ({ ...suivi(note), testId: note('test') }),
  }),
  ...cas('performance-lab.publierAvisCoachLab', {
    monde: 'labo-suivi',
    qui: 'coach',
    champs: (note) => ({ ...suivi(note), avisId: note('avisLabo') }),
  }),
  ...cas('performance-lab.creerMonRapport', {
    monde: 'journal',
    qui: 'ana',
    champs: () => RAPPORT,
    garde: nomsDe(RAPPORT),
  }),
  ...cas('performance-lab.partagerMonRapport', {
    monde: 'labo-suivi',
    qui: 'ana',
    champs: (note) => ({ ...suivi(note), rapportId: note('rapport') }),
    garde: ['affectationId'],
  }),
  ...cas('performance-lab.reprendreMonRapport', {
    doute: ACCES_OUVERT,
    monde: 'rapport-partage',
    qui: 'ana',
    champs: (note) => ({ ...suivi(note), rapportId: note('rapport') }),
  }),
  ...cas('performance-lab.supprimerMonRapport', {
    monde: 'labo-suivi',
    qui: 'ana',
    champs: (note) => ({ rapportId: note('rapport') }),
  }),
  ...cas('performance-lab.noterMesConditions', {
    monde: 'journal',
    qui: 'ana',
    champs: (note) => ({ sortieId: note('sortie'), temperature: '-4', vent: 'fort' }),
    garde: ['temperature', 'vent'],
  }),
  ...cas('performance-lab.garderMaComparaison', {
    monde: 'journal',
    qui: 'ana',
    champs: (note) => ({ a: note('sortie'), b: note('autreSortie'), note: 'Note fictive.' }),
    garde: ['note'],
  }),
  ...cas('performance-lab.retirerMaComparaison', {
    monde: 'labo',
    qui: 'ana',
    champs: (note) => ({ comparaisonId: note('comparaison') }),
  }),
  ...cas(
    'repetitions-course.noterMaRepetition',
    {
      cas: 'nouvelle',
      monde: 'objectif',
      qui: 'ana',
      champs: (note) => ({
        ...REPETITION,
        objectifId: note('objectif'),
        id: '',
        version: '',
        sortieId: note('sortie'),
      }),
      garde: ['sortieId', ...nomsDe(REPETITION)],
    },
    {
      cas: 'notes changées',
      monde: 'repetition',
      qui: 'ana',
      champs: (note) => ({
        ...REPETITION,
        objectifId: note('objectif'),
        id: note('repetition'),
        version: note('versionRepetition'),
        bilan: 'Autre bilan fictif',
      }),
      garde: nomsDe(REPETITION),
    },
  ),
  ...cas('repetitions-course.supprimerMaRepetition', {
    monde: 'repetition',
    qui: 'ana',
    champs: (note) => ({ objectifId: note('objectif'), id: note('repetition') }),
  }),
  ...cas('strategies-course.garderMaStrategie', {
    monde: 'objectif',
    qui: 'ana',
    champs: (note) => ({ ...STRATEGIE, objectifId: note('objectif') }),
    garde: ['nom', 'objectifId'],
  }),
  ...cas('strategies-course.renommerMaStrategie', {
    monde: 'strategie',
    qui: 'ana',
    champs: (note) => ({ id: note('strategie'), version: note('versionStrategie'), nom: 'Autre nom fictif' }),
    garde: ['nom'],
  }),
  ...cas('strategies-course.noterMesRavitaillements', {
    monde: 'strategie',
    qui: 'ana',
    champs: (note) => ({
      id: note('strategie'),
      version: note('versionStrategie'),
      lieu1: '5',
      prevu1: 'Eau fictive',
      pris1: '',
    }),
    garde: ['lieu1', 'prevu1', 'pris1'],
  }),
  ...cas('strategies-course.supprimerMaStrategie', {
    monde: 'strategie',
    qui: 'ana',
    champs: (note) => ({ id: note('strategie') }),
  }),

  // Organisations.
  ...deLEquipe('organisations-equipe.actionCreerOrganisation', {
    champs: () => ({ nom: 'Organisation fictive', pseudo: 'test-ana' }),
    garde: ['nom', 'pseudo'],
  }),
  ...deLEquipe('organisations-equipe.actionDesignerAdministration', {
    monde: 'organisation-refusee',
    champs: (note) => ({ organisationId: note('organisation'), pseudo: 'test-cara' }),
    garde: ['pseudo'],
  }),
  ...deLEquipe('organisations-equipe.actionFermerOrganisation', {
    monde: 'organisation',
    champs: (note) => ({ organisationId: note('organisation'), geste: 'fermer' }),
  }),
  ...cas('organisations.actionAccepterOrganisation', {
    monde: 'organisation-proposee',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation') }),
  }),
  ...cas('organisations.actionRefuserOrganisation', {
    monde: 'organisation-proposee',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation') }),
  }),
  ...cas('organisations.actionQuitterOrganisation', {
    monde: 'organisation-membres',
    qui: 'bob',
    champs: (note) => ({ organisationId: note('organisation') }),
  }),
  ...cas('organisations.actionInviterOrganisation', {
    monde: 'organisation',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation'), pseudo: 'test-cara', role: 'membre' }),
    garde: ['pseudo', 'role'],
  }),
  ...cas('organisations.actionRetirerInvitationOrganisation', {
    monde: 'organisation',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation'), usagerId: 'bob' }),
  }),
  ...cas('organisations.actionChangerRoleOrganisation', {
    monde: 'organisation-membres',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation'), usagerId: 'bob', role: 'gestion' }),
    garde: ['role'],
  }),
  ...cas('organisations.actionRetirerDeOrganisation', {
    monde: 'organisation-membres',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation'), usagerId: 'bob' }),
  }),
  ...cas('organisations.actionRenommerOrganisation', {
    monde: 'organisation',
    qui: 'ana',
    champs: (note) => ({ organisationId: note('organisation'), nom: 'Autre nom fictif' }),
    garde: ['nom'],
  }),

  // Équipe : modération, comptes, avis d'incident.
  ...deLEquipe('administration.appliquerDecision', {
    monde: 'signalement',
    champs: (note) => ({
      signalementId: note('signalement'),
      decision: 'masquer',
      regle: 'spam',
      explication: EXPLICATION,
    }),
    garde: ['regle', 'explication'],
  }),
  ...deLEquipe('administration.repondreAContestation', {
    monde: 'contestation',
    champs: (note) => ({ decisionId: note('decision'), choix: 'rejeter', reponse: EXPLICATION }),
    garde: ['choix', 'reponse'],
  }),
  ...deLEquipe('administration.chercherCompteEquipe', {
    champs: () => ({ recherche: 'test-ana' }),
    garde: ['recherche'],
    lecture: true,
  }),
  ...deLEquipe('administration.supprimerCompteEquipe', {
    champs: () => ({ compteId: 'bob', registre: 'on', confirmation: 'test-bob' }),
    garde: ['registre', 'confirmation'],
  }),
  ...deLEquipe('avis-incident.preparerAvisEquipe', { champs: () => AVIS_INCIDENT, garde: nomsDe(AVIS_INCIDENT) }),
  ...deLEquipe('avis-incident.envoyerAvisEquipe', {
    monde: 'avis-incident',
    champs: (note) => ({ avisId: note('avis'), registre: 'on', confirmation: 'ENVOYER' }),
    garde: ['registre', 'confirmation'],
    doute: { fr: /Ne le renvoyez pas tout de suite/u },
  }),
  ...deLEquipe('avis-incident.abandonnerAvisEquipe', {
    monde: 'avis-incident',
    champs: (note) => ({ avisId: note('avis') }),
  }),

  // Équipe : challenges, concours, partenaires et stages.
  ...deLEquipe(
    'campagnes-equipe.enregistrerChallenge',
    { cas: 'nouveau', champs: () => ({ campagneId: '', ...CAMPAGNE }), garde: nomsDe(CAMPAGNE) },
    {
      cas: 'modifié',
      monde: 'campagne-brouillon',
      champs: (note) => ({ campagneId: note('campagne'), ...CAMPAGNE, titreFr: 'Autre titre' }),
      garde: nomsDe(CAMPAGNE),
    },
  ),
  ...deLEquipe('campagnes-equipe.creerPiloteMontreal', {}),
  ...deLEquipe('campagnes-equipe.enregistrerReglement', {
    monde: 'campagne-brouillon',
    heure: '2026-11-25T15:00:00.000Z',
    champs: (note) => ({ campagneId: note('campagne'), ...REGLEMENT }),
    garde: nomsDe(REGLEMENT),
  }),
  ...deLEquipe(
    'campagnes-equipe.gererChallenge',
    {
      cas: 'publier',
      monde: 'campagne-brouillon',
      heure: '2026-11-25T15:00:00.000Z',
      champs: (note) => ({ campagneId: note('campagne'), geste: 'publier' }),
    },
    {
      cas: 'supprimer',
      monde: 'campagne-brouillon',
      champs: (note) => ({ campagneId: note('campagne'), geste: 'supprimer' }),
    },
    {
      cas: 'clore',
      monde: 'campagne-rejointe',
      champs: (note) => ({ campagneId: note('campagne'), geste: 'clore', periodeId: note('periode') }),
    },
    {
      cas: 'archiver',
      monde: 'campagne',
      heure: APRES_CHALLENGE,
      champs: (note) => ({ campagneId: note('campagne'), geste: 'archiver' }),
    },
    {
      cas: 'recalculer',
      monde: 'campagne-rejointe',
      champs: (note) => ({ campagneId: note('campagne'), geste: 'recalculer' }),
    },
  ),
  ...deLEquipe('concours-equipe.enregistrerReglesConcours', {
    monde: 'campagne',
    champs: (note) => ({
      campagneId: note('campagne'),
      exclusion: 'une-fois',
      semainesFinal: '1',
      delaiReponseJours: '14',
    }),
    garde: ['exclusion', 'semainesFinal', 'delaiReponseJours'],
  }),
  ...deLEquipe('concours-equipe.enregistrerValidation', {
    monde: 'concours',
    heure: APRES_CHALLENGE,
    champs: (note) => ({ campagneId: note('campagne'), type: 'juridique', reference: 'Avis fictif no 1' }),
    garde: ['reference'],
  }),
  ...deLEquipe(
    'concours-equipe.gererConcours',
    {
      cas: 'simuler',
      monde: 'concours',
      heure: APRES_CHALLENGE,
      champs: (note) => ({ campagneId: note('campagne'), geste: 'simuler', semaine: '1' }),
    },
    {
      cas: 'vérifier',
      monde: 'tirage',
      heure: APRES_CHALLENGE,
      champs: (note) => ({ campagneId: note('campagne'), geste: 'verifier', tirageId: note('tirage') }),
      lecture: true,
    },
    {
      cas: 'retirer une validation',
      monde: 'validations',
      heure: APRES_CHALLENGE,
      champs: (note) => ({ campagneId: note('campagne'), geste: 'retirer-validation', type: 'juridique' }),
    },
  ),
  ...deLEquipe('concours-equipe.suivrePersonne', {
    monde: 'tirage',
    heure: APRES_CHALLENGE,
    champs: (note) => ({
      tirageId: note('tirage'),
      rang: '1',
      suite: 'verifie',
      campagneId: note('campagne'),
    }),
    garde: ['suite'],
  }),
  ...deLEquipe(
    'partenaires-equipe.enregistrerMarque',
    { cas: 'nouvelle', champs: () => ({ marqueId: '', ...MARQUE, demonstration: 'on' }), garde: nomsDe(MARQUE) },
    {
      cas: 'modifiée',
      monde: 'marque',
      champs: (note) => ({ marqueId: note('marque'), ...MARQUE, nom: 'Autre marque' }),
      garde: nomsDe(MARQUE),
    },
  ),
  ...deLEquipe('partenaires-equipe.enregistrerAccord', {
    monde: 'marque',
    champs: (note) => ({ marqueId: note('marque'), accordLe: '2026-12-01', accordReference: 'Dossier fictif no 1' }),
    garde: ['accordLe', 'accordReference'],
  }),
  ...deLEquipe('partenaires-equipe.enregistrerPartenariat', {
    monde: 'partenariat',
    champs: (note) => ({
      partenariatId: note('partenariat'),
      marqueId: note('marque'),
      ...PARTENARIAT,
      brief: 'Autre consigne.',
    }),
    garde: nomsDe(PARTENARIAT),
  }),
  ...deLEquipe('partenaires-equipe.enregistrerLotDeMarque', {
    monde: 'partenariat',
    champs: (note) => ({ partenariatId: note('partenariat'), marqueId: note('marque'), lotId: '', ...LOT }),
    garde: nomsDe(LOT),
  }),
  ...deLEquipe('partenaires-equipe.enregistrerCodeDeMarque', {
    monde: 'partenariat',
    champs: (note) => ({ partenariatId: note('partenariat'), marqueId: note('marque'), avantageId: '', ...CODE }),
    garde: nomsDe(CODE),
  }),
  ...deLEquipe(
    'partenaires-equipe.gererMarque',
    {
      cas: 'ouvrir un accès',
      monde: 'marque-accord',
      champs: (note) => ({ marqueId: note('marque'), geste: 'ouvrir-acces', pseudo: 'test-marque' }),
      garde: ['pseudo'],
    },
    {
      cas: 'fermer un accès',
      monde: 'partenariat',
      champs: (note) => ({ marqueId: note('marque'), geste: 'fermer-acces', id: 'marque' }),
    },
    {
      cas: 'relier',
      monde: 'marque-accord',
      champs: (note) => ({ marqueId: note('marque'), geste: 'relier', campagneId: note('campagne') }),
      garde: ['campagneId'],
    },
    {
      cas: 'approuver',
      monde: 'partenariat',
      champs: (note) => ({ marqueId: note('marque'), geste: 'approuver', id: note('partenariat') }),
    },
    {
      cas: 'retirer',
      monde: 'partenariat-approuve',
      champs: (note) => ({ marqueId: note('marque'), geste: 'retirer', id: note('partenariat') }),
    },
    {
      cas: 'supprimer un lot',
      monde: 'partenariat',
      champs: (note) => ({ marqueId: note('marque'), geste: 'supprimer-lot', id: note('lot') }),
    },
    {
      cas: 'supprimer un code',
      monde: 'partenariat',
      champs: (note) => ({ marqueId: note('marque'), geste: 'supprimer-code', id: note('avantage') }),
    },
    {
      cas: 'confirmer',
      monde: 'partenariat',
      champs: (note) => ({ marqueId: note('marque'), geste: 'confirmer', type: 'lot', id: note('lot') }),
    },
    {
      cas: 'déconfirmer',
      monde: 'disponibilite-confirmee',
      champs: (note) => ({ marqueId: note('marque'), geste: 'deconfirmer', type: 'avantage', id: note('avantage') }),
    },
    {
      cas: 'terminer',
      monde: 'partenariat',
      champs: (note) => ({ marqueId: note('marque'), geste: 'terminer' }),
    },
  ),
  ...deLEquipe(
    'partenaires-equipe.gererDemande',
    { cas: 'traiter', monde: 'demande', champs: (note) => ({ id: note('demande'), geste: 'traiter' }) },
    { cas: 'supprimer', monde: 'demande', champs: (note) => ({ id: note('demande'), geste: 'supprimer' }) },
  ),
  ...cas('partenaires.demanderPartenariat', { qui: null, champs: () => DEMANDE, garde: nomsDe(DEMANDE) }),
  ...cas('partenaires.lireMonCode', {
    monde: 'partenariat-approuve',
    qui: 'ana',
    champs: (note) => ({ slug: 'essai-collectif', avantageId: note('avantage') }),
  }),
  ...cas('partenaires.confirmerDisponibilite', {
    monde: 'partenariat-approuve',
    qui: 'marque',
    champs: (note) => ({ type: 'lot', id: note('lot'), geste: 'confirmer' }),
  }),
  ...cas('partenaires.enregistrerUtilisations', {
    monde: 'partenariat-approuve',
    qui: 'marque',
    champs: (note) => ({ avantageId: note('avantage'), utilisations: '3' }),
    garde: ['utilisations'],
  }),
  ...deLEquipe(
    'stages-equipe.enregistrerStage',
    { cas: 'nouveau', champs: () => ({ stageId: '', vuLe: '', ...STAGE }), garde: nomsDe(STAGE) },
    {
      cas: 'modifié',
      monde: 'stage-brouillon',
      champs: (note) => ({ stageId: note('stage'), vuLe: note('versionStage'), ...STAGE, places: '12' }),
      garde: nomsDe(STAGE),
    },
  ),
  ...deLEquipe('stages-equipe.enregistrerJours', {
    monde: 'stage-brouillon',
    champs: (note) => ({ stageId: note('stage'), vuLe: note('versionStage'), jours: '2', ...JOURS_DU_STAGE }),
    garde: nomsDe(JOURS_DU_STAGE),
  }),
  ...deLEquipe(
    'stages-equipe.gererStage',
    {
      cas: 'relire',
      monde: 'stage-programme',
      champs: (note) => ({ stageId: note('stage'), vuLe: note('versionStage'), geste: 'relire' }),
    },
    {
      cas: 'publier',
      monde: 'stage-relu',
      champs: (note) => ({ stageId: note('stage'), vuLe: note('versionStage'), geste: 'publier' }),
    },
    {
      cas: 'fermer',
      monde: 'stage-publie',
      champs: (note) => ({ stageId: note('stage'), vuLe: '', geste: 'fermer', motif: 'complet' }),
      garde: ['motif'],
    },
    {
      cas: 'rouvrir',
      monde: 'stage-ferme',
      champs: (note) => ({ stageId: note('stage'), vuLe: '', geste: 'rouvrir' }),
    },
    {
      cas: 'archiver',
      monde: 'stage-ferme',
      champs: (note) => ({ stageId: note('stage'), vuLe: '', geste: 'archiver' }),
    },
    {
      cas: 'supprimer',
      monde: 'stage-brouillon',
      champs: (note) => ({ stageId: note('stage'), vuLe: '', geste: 'supprimer' }),
    },
  ),
  ...deLEquipe('stages-equipe.noterEcrit', {
    monde: 'stage-interet',
    champs: (note) => ({ stageId: note('stage'), usagerId: 'bob', geste: 'ecrit' }),
  }),
  ...cas(
    'stages.gererInteret',
    {
      cas: 'signaler',
      monde: 'stage-publie',
      qui: 'ana',
      champs: (note) => ({
        slug: 'stage-essai',
        geste: 'signaler',
        stageId: note('stage'),
        version: note('numeroStage'),
        accordVersion: ACCORD_INTERET.version,
        accord: 'on',
        majorite: 'on',
      }),
      garde: ['accord', 'majorite'],
    },
    {
      cas: 'retirer',
      monde: 'stage-interet',
      qui: 'bob',
      champs: (note) => ({ slug: 'stage-essai', geste: 'retirer', stageId: note('stage') }),
    },
  ),
];
