/**
 * Forme des données stockées par l'adaptateur local (un fichier JSON).
 * Ces objets ne sortent jamais tels quels vers une page : le mot de passe et les jetons restent sur le serveur.
 */

import type { StatutAffectation, StatutProgramme } from '@/lib/domain/coaching';
import type { EvenementAudit } from '@/lib/domain/audit';
import type { PlanEnregistre } from '@/lib/domain/plans-enregistres';
import type { TypeConsentement } from '@/lib/domain/consentements';
import { AGE_COMPTES_ANTERIEURS } from '@/lib/domain/age';

/** Plan enregistré dans Mon espace, rattaché à sa propriétaire. */
export interface PlanStocke extends PlanEnregistre {
  usagerId: string;
}

export interface UsagerStocke {
  id: string;
  pseudo: string;
  pseudoNormalise: string;
  courriel: string;
  motDePasse: string;
  profilPublic: boolean;
  biographie: string;
  creeLe: string;
  politiqueVersion: string;
  consentementLe: string;
  /** Adresse confirmée par le lien de vérification (A1, 2e partie) ; null tant qu'elle ne l'est pas. */
  courrielVerifieLe: string | null;
  /** Langue des courriels envoyés à ce compte. */
  langue: LangueCourriel;
  /**
   * Pays ou région de résidence déclaré à l'inscription (lib/domain/age.ts) ; null pour un compte créé avant ce choix.
   */
  pays: string | null;
  /** Âge minimal appliqué à l'inscription (13 à 16 ans) ; 14 pour les comptes créés avant le choix du pays. */
  ageMinimum: number;
}

/**
 * Consentement particulier (lib/domain/consentements.ts) : un accord par ligne, avec la version du texte lu. Le
 * retrait garde la ligne (preuve de l'accord passé) et met fin à l'accord.
 */
export interface ConsentementStocke {
  id: string;
  usagerId: string;
  type: TypeConsentement;
  version: string;
  accordeLe: string;
  retireLe: string | null;
}

/** Langues des courriels (gabarits français et anglais). */
export const LANGUES_COURRIEL = ['fr', 'en'] as const;
export type LangueCourriel = (typeof LANGUES_COURRIEL)[number];

/**
 * Jeton à usage unique envoyé par courriel (réinitialisation du mot de passe, vérification de l'adresse). Seule son
 * empreinte SHA-256 est gardée : le jeton lui-même n'existe que dans le courriel, et jamais dans la base.
 */
export const TYPES_JETON = ['reinitialisation', 'verification'] as const;
export type TypeJeton = (typeof TYPES_JETON)[number];

export interface JetonStocke {
  empreinte: string;
  type: TypeJeton;
  usagerId: string;
  creeLe: string;
  expireLe: string;
  utiliseLe: string | null;
}

/**
 * Courriel en file d'envoi. La file ne garde ni l'adresse, ni le texte, ni le jeton : au moment de l'envoi, la tâche
 * planifiée relit l'adresse et la langue du compte, crée le jeton s'il en faut un et compose le message.
 */
export const MODELES_COURRIEL = ['verification', 'reinitialisation', 'mot-de-passe-modifie'] as const;
export type ModeleCourriel = (typeof MODELES_COURRIEL)[number];
export const STATUTS_COURRIEL = ['en-attente', 'en-cours', 'envoye', 'echec', 'annule'] as const;
export type StatutCourriel = (typeof STATUTS_COURRIEL)[number];

export interface CourrielStocke {
  id: string;
  modele: ModeleCourriel;
  usagerId: string;
  creeLe: string;
  /** Prochain essai au plus tôt. */
  aEnvoyerLe: string;
  /** Au-delà, le message n'est plus envoyé (statut « annule ») : un lien demandé il y a longtemps n'a plus de sens. */
  perimeLe: string;
  statut: StatutCourriel;
  tentatives: number;
  /** Début de l'essai en cours ; un essai resté « en-cours » trop longtemps est repris. */
  verrouilleLe: string | null;
  traiteLe: string | null;
  /** Code d'erreur du dernier essai (code SMTP ou catégorie), jamais l'adresse ni la réponse brute du serveur. */
  erreur: string | null;
}

export interface SessionStockee {
  empreinte: string;
  usagerId: string;
  creeLe: string;
  expireLe: string;
}

export interface CommentaireStocke {
  id: string;
  auteurId: string;
  texte: string;
  creeLe: string;
  masque: boolean;
}

export interface SortieStockee {
  id: string;
  auteurId: string;
  date: string;
  type: string;
  titre: string;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  notes: string;
  /**
   * Fréquence cardiaque moyenne et maximale d'un fichier importé (battements par minute). Données de santé : gardées
   * seulement avec l'accord « sante », visibles de l'autrice seulement, effacées au retrait de l'accord.
   */
  fcMoyenne: number | null;
  fcMax: number | null;
  origine: 'saisie' | 'fichier' | 'strava';
  partage: 'prive' | 'membres';
  partageLe: string | null;
  bravos: string[];
  commentaires: CommentaireStocke[];
  masquee: boolean;
  creeLe: string;
  modifieLe: string;
}

export interface BlocageStocke {
  auteurId: string;
  cibleId: string;
  creeLe: string;
}

export type TypeCible = 'sortie' | 'commentaire' | 'membre';

export interface SignalementStocke {
  id: string;
  signaleParId: string | null;
  cibleType: TypeCible;
  cibleId: string;
  sortieId: string | null;
  motif: string;
  precision: string;
  creeLe: string;
  statut: 'ouvert' | 'traite' | 'classe';
  cibleSupprimee: boolean;
}

/** Rôle coach accordé par l'équipe RUNAX. Un compte n'obtient jamais ce rôle à l'inscription. */
export interface CoachStocke {
  usagerId: string;
  accordeLe: string;
  accordeParId: string;
}

/** Rattachement d'une athlète à un coach, proposé par l'équipe. Actif seulement après l'accord de l'athlète. */
export interface AffectationStockee {
  id: string;
  coachId: string;
  athleteId: string;
  statut: StatutAffectation;
  proposeeLe: string;
  proposeeParId: string;
  repondueLe: string | null;
  termineeLe: string | null;
}

/** Programme rédigé par un coach pour une athlète rattachée. */
export interface ProgrammeStocke {
  id: string;
  coachId: string;
  athleteId: string;
  titre: string;
  contenu: string;
  statut: StatutProgramme;
  creeLe: string;
  modifieLe: string;
  publieLe: string | null;
}

export interface Donnees {
  version: 1;
  usagers: UsagerStocke[];
  sessions: SessionStockee[];
  sorties: SortieStockee[];
  blocages: BlocageStocke[];
  signalements: SignalementStocke[];
  /** Journal d'audit. Absent des fichiers créés avant son ajout : il est alors lu comme vide. */
  audit?: EvenementAudit[];
  /** Plans enregistrés dans Mon espace. Absents des fichiers créés avant leur ajout : ils sont lus comme vides. */
  plans?: PlanStocke[];
  /** Coachs, affectations et programmes. Absents des fichiers créés avant ce rôle : ils sont lus comme vides. */
  coachs?: CoachStocke[];
  affectations?: AffectationStockee[];
  programmes?: ProgrammeStocke[];
  /** Jetons à usage unique et file d'envoi des courriels (A1, 2e partie). Absents des fichiers plus anciens. */
  jetons?: JetonStocke[];
  courriels?: CourrielStocke[];
  /** Consentements particuliers (conformité, C1). Absents des fichiers plus anciens. */
  consentements?: ConsentementStocke[];
}

/**
 * Complète un fichier écrit avant l'ajout de champs : adresse non vérifiée, courriels en français, pays inconnu et
 * âge minimal de 14 ans, aucune fréquence cardiaque. L'application et l'outil de migration lisent ainsi les mêmes
 * valeurs.
 */
export function completerDonnees(d: Donnees): Donnees {
  for (const usager of d.usagers) {
    const brut = usager as Partial<UsagerStocke> & UsagerStocke;
    brut.courrielVerifieLe ??= null;
    brut.langue ??= 'fr';
    // Conformité (C1) : un compte créé avant le choix du pays a confirmé avoir 14 ans ou plus.
    brut.pays ??= null;
    brut.ageMinimum ??= AGE_COMPTES_ANTERIEURS;
  }
  for (const sortie of d.sorties) {
    const brut = sortie as Partial<SortieStockee> & SortieStockee;
    brut.fcMoyenne ??= null;
    brut.fcMax ??= null;
  }
  return d;
}

export function donneesVides(): Donnees {
  return {
    version: 1,
    usagers: [],
    sessions: [],
    sorties: [],
    blocages: [],
    signalements: [],
    audit: [],
    plans: [],
    coachs: [],
    affectations: [],
    programmes: [],
    jetons: [],
    courriels: [],
    consentements: [],
  };
}
