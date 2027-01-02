/**
 * Forme des données stockées par l'adaptateur local (un fichier JSON).
 * Ces objets ne sortent jamais tels quels vers une page : le mot de passe et les jetons restent sur le serveur.
 */

import { createHash } from 'node:crypto';
import type { CibleAvis, ContenuAvis, StatutAvis } from '@/lib/domain/avis-incident';
import type { StatutAffectation, StatutProgramme } from '@/lib/domain/coaching';
import type { EvenementAudit } from '@/lib/domain/audit';
import type { PlanEnregistre } from '@/lib/domain/plans-enregistres';
import type { TypeConsentement } from '@/lib/domain/consentements';
import type { EtatDecision, RegleCommunaute, StatutContestation, TypeCibleDecision } from '@/lib/domain/moderation';
import type { Locale } from '@/lib/i18n/locales';
import { AGE_COMPTES_ANTERIEURS } from '@/lib/domain/age';
import { REGLAGES_PAR_DEFAUT } from '@/lib/domain/avis';
import {
  ACCES_PAR_DEFAUT,
  FUSEAU_CLUB_PAR_DEFAUT,
  type AccesClub,
  type PublicationClub,
  type ReponseSortie,
  type RoleClub,
} from '@/lib/domain/clubs';
import { CODES_ALERTE_SANTE, type CodeAlerte, type StatutAlerte } from '@/lib/domain/pilotage';
import type { OrigineSortie, SportSortie, TerrainSortie } from '@/lib/domain/sorties';
import type { CollectionsDecrites } from './modele-decrit';
import { rattacherAuxSuivis } from './rattachement';

/** Identifiant de l'accord sous lequel chaque texte libre d'une sortie a été écrit ; null sans accord. */
export interface AccordsNotes {
  ressenti: string | null;
  notes: string | null;
}

/** Plan enregistré dans Mon espace, rattaché à sa propriétaire. */
export interface PlanStocke extends PlanEnregistre {
  usagerId: string;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId?: string | null;
}

export interface UsagerStocke {
  id: string;
  pseudo: string;
  pseudoNormalise: string;
  /** Prénom d’affichage. Vide : l’écran Aujourd’hui dit seulement « Bonjour ». */
  prenom?: string;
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
  /**
   * Nouvelle adresse demandée depuis Mon espace, pas encore confirmée par le lien qui lui est envoyé ; null sans demande
   * en cours. Elle ne remplace l'adresse du compte qu'à la confirmation (lib/serveur/securite-compte.ts).
   */
  courrielEnAttente: string | null;
  /** Instant de cette demande : un lien créé avant ne sert plus ; la purge planifiée retire la demande après 7 jours. */
  courrielEnAttenteLe: string | null;
  /**
   * Secret TOTP (base32) du second facteur. Null tant qu'il n'est pas préparé. Jamais exporté, jamais envoyé par
   * courriel. Avec `secondFacteurCodes`, ou ni l'un ni l'autre.
   */
  secondFacteurSecret: string | null;
  /** Empreintes JSON des codes de secours. Null avec le secret. */
  secondFacteurCodes: string | null;
  /** Instant de confirmation du premier code. Null : préparé, mais la connexion n'exige pas encore le second facteur. */
  secondFacteurActiveLe: string | null;
  /**
   * Dernière période TOTP acceptée (pas de 30 secondes). Une période égale ou plus ancienne est refusée.
   * Null tant qu'aucun code n'a été accepté.
   */
  secondFacteurDernierPas: number | null;
}

/**
 * Consentement particulier (lib/domain/consentements.ts) : un accord par ligne, avec la version et la langue du texte
 * lu. Le retrait garde la ligne (preuve de l'accord passé) et met fin à l'accord.
 */
export interface ConsentementStocke {
  id: string;
  usagerId: string;
  type: TypeConsentement;
  version: string;
  /** Langue du texte lu, celle de la page où l'accord a été donné (migration 0018 : « fr » pour les accords d'avant). */
  langue: Locale;
  accordeLe: string;
  retireLe: string | null;
  /** Cause connue de la fermeture ; les anciens accords peuvent ne pas la documenter. */
  causeFin?: 'retrait' | 'renouvellement' | null;
}

/** Langues des courriels (gabarits français et anglais). */
export const LANGUES_COURRIEL = ['fr', 'en'] as const;
export type LangueCourriel = (typeof LANGUES_COURRIEL)[number];

/**
 * Jeton à usage unique envoyé par courriel (réinitialisation du mot de passe, vérification de l'adresse, nouvelle
 * adresse, rétablissement de l'ancienne adresse). Seule son empreinte SHA-256 est gardée : le jeton lui-même n'existe
 * que dans le courriel, et jamais dans la base.
 */
export const TYPES_JETON = [
  'reinitialisation',
  'verification',
  'changement-adresse',
  'retablissement-adresse',
  'second-facteur',
] as const;
export type TypeJeton = (typeof TYPES_JETON)[number];

export interface JetonStocke {
  empreinte: string;
  type: TypeJeton;
  usagerId: string;
  creeLe: string;
  expireLe: string;
  utiliseLe: string | null;
  /**
   * Adresse que le lien rétablit : seulement pour le type « retablissement-adresse », envoyé à cette adresse dans
   * l'avis qui suit un changement. Tant que ce lien vaut, l'adresse reste réservée à ce compte ; elle part avec le
   * jeton. Null pour tous les autres types.
   */
  courrielARetablir: string | null;
}

/**
 * Courriel en file d'envoi. La file ne garde ni le texte ni le jeton : au moment de l'envoi, la tâche planifiée relit
 * l'adresse et la langue du compte, crée le jeton s'il en faut un et compose le message. Deux exceptions : l'avis envoyé
 * à l'ancienne adresse après un changement, et celui envoyé à l'adresse remplacée par un rétablissement, gardent cette
 * adresse (`destinataire`) jusqu'à leur traitement. Un avis d'incident renvoie au texte écrit une fois par l'équipe
 * (`avisId`, AvisIncidentStocke).
 */
export const MODELES_COURRIEL = [
  'verification',
  'reinitialisation',
  'mot-de-passe-modifie',
  'moderation',
  'changement-adresse',
  'adresse-modifiee',
  'adresse-retablie',
  'avis-incident',
  'avis-club',
] as const;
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
  /**
   * Adresse à utiliser à la place de celle du compte : seulement pour l'avis « adresse-modifiee », envoyé à l'ancienne
   * adresse, et pour l'avis « adresse-retablie », envoyé à l'adresse remplacée par un rétablissement. Effacée dès que
   * le message est envoyé, abandonné ou annulé ; null pour tous les autres modèles.
   */
  destinataire: string | null;
  /** Avis d'incident dont ce message porte le texte ; null pour tous les autres modèles. */
  avisId: string | null;
}

/**
 * Avis aux personnes touchées par un incident de confidentialité (lib/serveur/avis-incident.ts). Le texte est écrit
 * une fois, en français et en anglais ; à l'envoi, chaque compte avisé reçoit un message dans la file, qui renvoie à
 * ce texte. Il ne contient aucun renseignement sur une personne.
 */
export interface AvisIncidentStocke {
  id: string;
  creeLe: string;
  statut: StatutAvis;
  cible: CibleAvis;
  /**
   * Comptes choisis par l'équipe, le temps de la préparation ; vide pour « tous » et une fois l'avis envoyé : chaque
   * compte a alors son message dans la file.
   */
  destinataires: string[];
  contenu: ContenuAvis;
  envoyeLe: string | null;
  /** Messages mis en file à l'envoi ; null tant que l'avis n'est pas envoyé. */
  nombre: number | null;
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
  /**
   * Suspendu par la reprise d'une sauvegarde, qui ne dit pas s'il a été supprimé depuis : gardé, son auteur seul le lit et
   * le remet ou l'efface. Null pour un commentaire en place.
   */
  suspenduLe: string | null;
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
  /** Cadence moyenne lue dans le fichier. Null si le fichier ne la donne pas. */
  cadenceMoyenne?: number | null;
  /** SHA-256 du fichier importé, pour refuser un second envoi du même fichier. Null hors import. */
  empreinteFichier?: string | null;
  /** Tours du fichier, sans coordonnées. Null si le fichier n'en contient pas. */
  tours?: import('@/lib/domain/tours').ToursStockes | null;
  /** Temps de passage au kilomètre, en secondes. Null si le fichier ne permet pas de les lire. */
  passages?: import('@/lib/domain/passages').PassagesStockes | null;
  /** Ressenti libre, distinct des notes partagées. Vide si la sortie est antérieure au cœur V1. */
  ressenti: string;
  /** Effort ressenti de 1 à 10. Null si la personne ne l'a pas indiqué. */
  rpe: number | null;
  /**
   * Dessin normalisé, sans latitude ni longitude. Null si la sortie n'a pas de tracé, ou si le rognage
   * de confidentialité ne laisse pas assez de points.
   */
  traceGps?: import('@/lib/domain/trace-stockee').TraceStockee | null;
  /** Vrai seulement si un import a été rogné et qu’aucun dessin publiable n’est resté. */
  traceMasquee?: boolean;
  /** Instant du départ (ISO 8601, UTC), quand la source le donne ; null pour une sortie écrite à la main. */
  debutLe: string | null;
  /** Fuseau IANA du lieu, quand la source le donne avec l'instant du départ. */
  fuseau: string | null;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  origine: OrigineSortie;
  /** Connecteur et identifiant qu'il donne à l'activité : le même envoi, reçu deux fois, ne crée qu'une sortie. */
  sourceExterne: string | null;
  identifiantExterne: string | null;
  /** Instant, chez le fournisseur, du dernier changement appliqué ; null pour toute autre sortie. */
  versionSource: string | null;
  /** La personne a corrigé les chiffres d'une sortie venue d'un connecteur : il ne les change plus. */
  chiffresCorriges: boolean;
  /** La personne a dit que cette sortie n'en répète pas une autre du même jour. */
  distincte: boolean;
  partage: 'prive' | 'membres';
  partageLe: string | null;
  bravos: string[];
  commentaires: CommentaireStocke[];
  masquee: boolean;
  creeLe: string;
  modifieLe: string;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId?: string | null;
  /** Accord « recuperation » en cours quand chacun de ces textes a été écrit : corriger la distance n'y touche pas. */
  accordsNotes?: AccordsNotes | null;
}

export interface BlocageStocke {
  auteurId: string;
  cibleId: string;
  creeLe: string;
}

/**
 * Ce qu'on peut signaler : une sortie, un commentaire, un profil, un club, un challenge ou un événement (0019), une
 * publication de club (0023).
 */
export type TypeCible = 'sortie' | 'commentaire' | 'membre' | 'club' | 'challenge' | 'evenement' | 'publication';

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
  /** Fermeture par l'équipe (C2) ; null tant que le signalement est ouvert. */
  fermeLe: string | null;
}

/**
 * Décision de retrait d'une sortie ou d'un commentaire (conformité, C2) : règle enfreinte et explication écrites pour
 * l'auteur, puis sa contestation éventuelle et la réponse de l'équipe. Le nom de la personne de l'équipe n'y figure
 * pas : le journal d'audit garde qui a agi.
 */
export interface DecisionStockee {
  id: string;
  /** Signalement d'origine : simple référence, gardée si la personne qui a signalé supprime son compte. */
  signalementId: string | null;
  cibleType: TypeCibleDecision;
  /** La sortie, le commentaire, ou le compte dont le profil est visé (alors égal à auteurId). */
  cibleId: string;
  /** La sortie elle-même, ou celle qui porte le commentaire ; null pour un profil. */
  sortieId: string | null;
  auteurId: string;
  regle: RegleCommunaute;
  explication: string;
  decideLe: string;
  /** « en-vigueur » tant que le contenu reste masqué, ou la mesure sur le profil appliquée, par cette décision. */
  etat: EtatDecision;
  leveeLe: string | null;
  contestation: StatutContestation;
  /** Texte de l'auteur ; vide sans contestation. */
  contestationTexte: string;
  contesteLe: string | null;
  /** Réponse de l'équipe à la contestation ; vide tant qu'elle n'est pas donnée. */
  reponse: string;
  reponduLe: string | null;
  /**
   * Mesures sur un profil (migration 0007) ; faux et vides pour une sortie ou un commentaire.
   * - pseudoRemplace : le pseudo a été remplacé par pseudoAttribue, un pseudo neutre ;
   * - ancienPseudo : le pseudo retiré, gardé tant que la décision est en vigueur pour qu'il ne soit pas repris ;
   * - presentationRetiree : la présentation a été retirée du profil ;
   * - anciennePresentation : la présentation retirée, gardée le temps de la contestation (lib/domain/conservation.ts).
   */
  pseudoRemplace: boolean;
  ancienPseudo: string;
  pseudoAttribue: string;
  presentationRetiree: boolean;
  anciennePresentation: string;
}

/** Rôle coach accordé par l'équipe. Un compte n'obtient jamais ce rôle à l'inscription. */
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
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId?: string | null;
}

/** Profil d'onboarding du coureur. Une ligne par compte. */
export interface ProfilCoureurStocke {
  usagerId: string;
  discipline: string;
  objectif: string;
  niveau: string;
  volumeHebdoMin: number;
  disponibilites: string;
  historique: string;
  misAJourLe: string;
  /** Identifiants de modules d'académie lus, séparés par un espace. */
  modulesTermines: string;
}

/** Abonnement au coaching humain. Une ligne par compte. */
export interface AbonnementStocke {
  usagerId: string;
  statut: 'aucun' | 'incomplet' | 'actif' | 'impaye' | 'resilie';
  clientStripe: string | null;
  abonnementStripe: string | null;
  misAJourLe: string;
  /**
   * Horodatage Stripe du dernier avis appliqué. Null si l'état vient d'une réception sans horloge Stripe :
   * l'heure de réception ne sert pas à écarter un avis plus récent.
   */
  evenementLe: string | null;
  /** Forfait du catalogue (0043). Absent des lignes d'avant : human-coach si le statut n'est pas « aucun ». */
  forfait?: 'free' | 'plus' | 'performance' | 'human-coach';
}

/** Événement Stripe déjà traité. L'identifiant Stripe est la clé d'idempotence. */
export interface EvenementPaiementStocke {
  id: string;
  typeEvenement: string;
  recuLe: string;
}

/** Message du fil Athlète ↔ Coach. */
export interface MessageCoachStocke {
  id: string;
  athleteId: string;
  coachId: string;
  auteurId: string;
  texte: string;
  creeLe: string;
  /**
   * Code de l'alerte d'où vient un message automatique (migration 0019) ; null pour un message écrit par une personne.
   * Le fil l'affiche comme automatique, dans la langue de la page ; le texte gardé reste celui de l'envoi.
   */
  alerteCode: CodeAlerte | null;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId?: string | null;
  /** Accord « recuperation » en cours à ce moment, pour une donnée de santé (migration 0029). */
  consentementId?: string | null;
}

/** Synthèse des 7 jours, écrite par la tâche ou à l'ouverture du poste. `charge` est nulle si les données manquent. Les zéros historiques restent des zéros. */
export interface SyntheseHebdoStockee {
  usagerId: string;
  fin: string;
  seancesRpe: number;
  charge: number | null;
  suffisant: boolean;
  calculeLe: string;
}

/** Alerte de suivi. Le passage à un statut final est une décision du coach. Le programme n'est pas touché. */
export interface AlerteSuiviStockee {
  id: string;
  athleteId: string;
  code: CodeAlerte;
  statut: StatutAlerte;
  fenetreFin: string;
  detail: string;
  detecteeLe: string;
  decideeLe: string | null;
  /** Motif d'un refus. Null tant que l'alerte n'est pas ignorée. */
  motifDecision?: string | null;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId?: string | null;
  /** Accord « recuperation » en cours à ce moment, pour une donnée de santé (migration 0029). */
  consentementId?: string | null;
}

/** Bilan de récupération d'un jour. Une valeur non saisie reste nulle. */
export interface BilanRecuperationStocke {
  athleteId: string;
  dateBilan: string;
  fatigue: number | null;
  sommeilMin: number | null;
  qualiteSommeil: number | null;
  note: string | null;
  saisiLe: string;
  /** Suivi pendant lequel la ligne a été écrite (migration 0029) ; null hors de tout suivi, ou quand on l'ignore. */
  affectationId?: string | null;
  /** Accord « recuperation » en cours à ce moment, pour une donnée de santé (migration 0029). */
  consentementId?: string | null;
}

/** Rappel choisi par la personne. Inactif tant qu'elle ne l'a pas demandé. */
export interface PreferenceRappelStockee {
  usagerId: string;
  actif: boolean;
  delaiJours: number;
  misAJourLe: string;
}

/** Rappel déjà créé par la tâche. `luLe` vide tant que la personne ne l'a pas vu. */
export interface RappelEnvoyeStocke {
  id: string;
  usagerId: string;
  creeLe: string;
  luLe: string | null;
  motif: string;
}

export interface Donnees extends CollectionsDecrites {
  version: 1;
  /** Copie issue d'une restauration, en quarantaine (stockage.ts). Absent d'un fichier en service. */
  reprise?: { sha256: string };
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
  /** Décisions de modération motivées (conformité, C2). Absentes des fichiers plus anciens. */
  decisions?: DecisionStockee[];
  /** Avis d'incident de confidentialité (migration 0006). Absents des fichiers plus anciens. */
  avisIncidents?: AvisIncidentStocke[];
  /** Cœur V1 (migration 0010). Absents des fichiers plus anciens. */
  profils?: ProfilCoureurStocke[];
  abonnements?: AbonnementStocke[];
  evenementsPaiement?: EvenementPaiementStocke[];
  messagesCoach?: MessageCoachStocke[];
  /** Poste de pilotage (migration 0013). Absents des fichiers plus anciens. */
  synthesesHebdo?: SyntheseHebdoStockee[];
  alertesSuivi?: AlerteSuiviStockee[];
  preferencesRappels?: PreferenceRappelStockee[];
  rappelsEnvoyes?: RappelEnvoyeStocke[];
  /** Bilans de récupération (migration 0014). Absents des fichiers plus anciens. */
  bilansRecuperation?: BilanRecuperationStocke[];
  /** Clubs, challenges et événements (migration 0017). Absents des fichiers plus anciens. */
  clubs?: ClubStocke[];
  clubMembres?: MembreClubStocke[];
  challenges?: ChallengeStocke[];
  challengeParticipants?: ParticipantChallengeStocke[];
  evenementsSportifs?: EvenementSportifStocke[];
  evenementParticipants?: ParticipantEvenementStocke[];
}

export interface ClubStocke {
  id: string;
  nom: string;
  description: string;
  createurId: string;
  creeLe: string;
  masque: boolean;
  /** Adresse lisible : /clubs/[slug]. Elle ne change plus après la création. */
  slug: string;
  acces: AccesClub;
  publication: PublicationClub;
  /** Fuseau de ses prochaines sorties ; chaque sortie garde le sien. */
  fuseau: string;
}

export interface MembreClubStocke {
  clubId: string;
  usagerId: string;
  role: RoleClub;
  rejointLe: string;
  /** Faux : la personne a coupé les avis de ce club. */
  avis: boolean;
}

export interface ChallengeStocke {
  id: string;
  clubId: string | null;
  titre: string;
  description: string;
  debut: string;
  fin: string;
  createurId: string;
  creeLe: string;
  masque: boolean;
}

export interface ParticipantChallengeStocke {
  challengeId: string;
  usagerId: string;
  rejointLe: string;
}

/** Événement ouvert à tous les membres du site, ou sortie de club (clubId), réservée aux membres du club. */
export interface EvenementSportifStocke {
  id: string;
  titre: string;
  lieu: string;
  /** Jour civil, dans son fuseau. */
  debutLe: string;
  description: string;
  createurId: string;
  creeLe: string;
  masque: boolean;
  clubId: string | null;
  /** « HH:MM » dans son fuseau ; toujours présente pour une sortie de club. */
  heure: string | null;
  fuseau: string;
  annuleLe: string | null;
  /** Instant où les rappels de la veille sont partis ; null tant qu'ils restent à faire. */
  rappeleLe: string | null;
}

export interface ParticipantEvenementStocke {
  evenementId: string;
  usagerId: string;
  rejointLe: string;
  /** Présence annoncée. Un événement ouvert à tous n'a que des « oui » : s'inscrire, ou partir. */
  reponse: ReponseSortie;
}

/**
 * Signalement d'un club, d'un challenge ou d'un événement tel qu'un fichier écrit avant la migration 0019 le gardait, à
 * part. completerDonnees le range avec les autres signalements.
 */
interface SignalementSocialAncien {
  id: string;
  signaleParId: string | null;
  cibleType: 'club' | 'challenge' | 'evenement';
  cibleId: string;
  motif: string;
  precision: string;
  creeLe: string;
  statut: 'ouvert' | 'traite' | 'classe';
}

type Enregistrement = Record<string, unknown>;

function estEnregistrement(valeur: unknown): valeur is Enregistrement {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

/** Entrées d'une collection du fichier ; une entrée illisible est passée : l'analyse de la migration la signale. */
function entrees(brut: Enregistrement, cle: string): Enregistrement[] {
  const liste = brut[cle];
  return Array.isArray(liste) ? liste.filter(estEnregistrement) : [];
}

/**
 * Fait à un fichier JSON ce que les migrations 0019, 0020 et 0023 font à la base. L'application (completerDonnees) et l'outil
 * de migration (lireFichierDonnees) l'appellent sur ce qu'ils viennent de lire ; sans effet sur un fichier à jour.
 */
export function reprendreAncienFichier(brut: Enregistrement): void {
  rangerSignalementsSociaux(brut);
  marquerMessagesAutomatiques(brut);
  // Une copie en quarantaine garde tout : rien n'en part sans une commande qui le demande (sauvegarde/fermeture.ts).
  if (brut.reprise === undefined) {
    retirerDonneesSansAccord(brut);
    retirerInscriptionsHorsClub(brut);
  }
  completerClubs(brut);
  completerAvis(brut);
  // Demandes de stage écrites avant la migration 0037, commentaires écrits avant la 0038 : aucun n'était suspendu.
  remplisseurDe(brut)('stageInterets', () => ({ suspendueLe: null }));
  for (const sortie of entrees(brut, 'sorties')) remplisseurDe(sortie)('commentaires', () => ({ suspenduLe: null }));
}

/** Adresse neutre d'un club créé avant la migration 0023, la même que celle qu'elle calcule. */
function adresseClubAncien(id: string): string {
  return `club-${createHash('sha256').update(id, 'utf8').digest('hex').slice(0, 10)}`;
}

/** Donne à chaque entrée d'une collection les champs qui lui manquent, sans toucher à ceux qu'elle a. */
function remplisseurDe(brut: Enregistrement) {
  return (cle: string, valeurs: (entree: Enregistrement) => Enregistrement): void => {
    for (const entree of entrees(brut, cle)) {
      for (const [champ, valeur] of Object.entries(valeurs(entree))) {
        if (!(champ in entree)) entree[champ] = valeur;
      }
    }
  };
}

/**
 * Champs que la migration 0023 ajoute aux clubs et aux événements, avec ses valeurs : adresse neutre, club visible des
 * seuls membres du site comme avant, événement ouvert et sans heure, inscription qui vaut « oui ».
 */
function completerClubs(brut: Enregistrement): void {
  const completer = remplisseurDe(brut);
  completer('clubs', ({ id }) => ({
    slug: adresseClubAncien(String(id)),
    acces: ACCES_PAR_DEFAUT,
    publication: 'equipe',
    fuseau: FUSEAU_CLUB_PAR_DEFAUT,
  }));
  completer('clubMembres', () => ({ avis: true }));
  completer('evenementsSportifs', () => ({
    clubId: null,
    heure: null,
    fuseau: FUSEAU_CLUB_PAR_DEFAUT,
    annuleLe: null,
    rappeleLe: null,
  }));
  completer('evenementParticipants', () => ({ reponse: 'oui' }));
}

/** Notifications des challenges (migration 0025) : un avis d'avant parlait d'un club ; le rappel attend qu'on le demande. */
function completerAvis(brut: Enregistrement): void {
  const completer = remplisseurDe(brut);
  completer('avis', () => ({ campagneId: null, periodeId: null }));
  completer('preferencesAvis', () => ({
    challenges: REGLAGES_PAR_DEFAUT.challenges,
    rappelsChallenge: REGLAGES_PAR_DEFAUT.rappelsChallenge,
  }));
  completer('campagnes', () => ({ departAnnonceLe: null }));
  completer('campagnePeriodes', () => ({ rappeleeLe: null }));
}

/**
 * Signalements sociaux d'un fichier antérieur à la migration 0019, rangés avec les autres comme elle le fait : aucune
 * sortie, fermés à leur date de création s'ils l'étaient, cible marquée supprimée si elle n'existe plus.
 */
function rangerSignalementsSociaux(brut: Enregistrement): void {
  const anciens = brut.signalementsSocial;
  delete brut.signalementsSocial;
  if (!Array.isArray(anciens)) return;
  const signalements = Array.isArray(brut.signalements) ? (brut.signalements as Enregistrement[]) : [];
  const ids = (cle: string) => new Set(entrees(brut, cle).map((e) => e.id));
  const existants = { club: ids('clubs'), challenge: ids('challenges'), evenement: ids('evenementsSportifs') };
  const deja = new Set(signalements.map((g) => g?.id));
  for (const ancien of anciens as SignalementSocialAncien[]) {
    if (ancien === null || typeof ancien !== 'object' || deja.has(ancien.id)) continue;
    signalements.push({
      id: ancien.id,
      signaleParId: ancien.signaleParId,
      cibleType: ancien.cibleType,
      cibleId: ancien.cibleId,
      sortieId: null,
      motif: ancien.motif,
      precision: ancien.precision,
      creeLe: ancien.creeLe,
      statut: ancien.statut,
      cibleSupprimee: !(existants[ancien.cibleType]?.has(ancien.cibleId) ?? false),
      fermeLe: ancien.statut === 'ouvert' ? null : ancien.creeLe,
    });
  }
  brut.signalements = signalements;
}

/** Fin des messages automatiques d'avant la migration 0019, après le détail de l'alerte. Texte figé, le sien. */
const SUITE_ANCIEN_MESSAGE = ' Le coach confirme l’alerte. Le programme n’est pas modifié.';

/**
 * Messages d'avant la migration 0019, qui ne disaient pas s'ils étaient automatiques : chacun reçoit le code de l'alerte
 * qui l'a écrit, retrouvée comme dans la migration (même athlète, même instant, le coach pour auteur, texte exact), ou
 * null pour un message écrit par une personne.
 */
function marquerMessagesAutomatiques(brut: Enregistrement): void {
  const validees = entrees(brut, 'alertesSuivi').filter(
    (a) => a.statut === 'validee' || a.statut === 'validee_envoyee',
  );
  for (const message of entrees(brut, 'messagesCoach')) {
    if ('alerteCode' in message) continue;
    const alerte = validees.find(
      (a) =>
        message.auteurId === message.coachId &&
        message.athleteId === a.athleteId &&
        Date.parse(String(message.creeLe)) === Date.parse(String(a.decideeLe)) &&
        message.texte === `${String(a.detail)}${SUITE_ANCIEN_MESSAGE}`,
    );
    message.alerteCode = alerte?.code ?? null;
  }
}

/** Ne garde d'une collection que les entrées voulues. Une entrée illisible reste, pour l'analyse de la migration. */
function garder(brut: Enregistrement, cle: string, voulue: (entree: Enregistrement) => boolean): void {
  const liste = brut[cle];
  if (Array.isArray(liste)) brut[cle] = liste.filter((entree) => !estEnregistrement(entree) || voulue(entree));
}

/**
 * Migration 0020 : bilans de récupération, alertes de santé et messages automatiques qui les citent, gardés pour une
 * personne qui n'a pas d'accord « recuperation » actif.
 */
function retirerDonneesSansAccord(brut: Enregistrement): void {
  const recuperation = entrees(brut, 'consentements').filter((c) => c.type === 'recuperation');
  const actifs = new Set(recuperation.filter((c) => c.retireLe === null).map((c) => c.usagerId));
  // Les accords sont rangés dans l'ordre d'insertion (y compris lors d'un transfert PostgreSQL → JSON).
  // Après l'adoption d'un renouvellement interrompu, l'ancien accord est fermé mais le nouvel accord n'existe pas.
  // Conserver les données du propriétaire ne rouvre aucun accès : la lecture du coach exige l'accord actuel.
  // Une fermeture plus récente par retrait explicite ou de cause inconnue ne bénéficie pas de cette exception.
  const derniers = new Map(recuperation.map((c) => [c.usagerId, c]));
  const garderPour = (athleteId: unknown) => {
    const dernier = derniers.get(athleteId);
    return actifs.has(athleteId) || (typeof dernier?.retireLe === 'string' && dernier.causeFin === 'renouvellement');
  };
  const permis = (code: unknown, athleteId: unknown) =>
    !(CODES_ALERTE_SANTE as readonly unknown[]).includes(code) || garderPour(athleteId);
  garder(brut, 'messagesCoach', (message) => permis(message.alerteCode, message.athleteId));
  garder(brut, 'alertesSuivi', (alerte) => permis(alerte.code, alerte.athleteId));
  garder(brut, 'bilansRecuperation', (bilan) => garderPour(bilan.athleteId));
}

/** Migration 0020 : inscriptions au challenge réservé d'un club, gardées pour une personne qui n'en est pas membre. */
function retirerInscriptionsHorsClub(brut: Enregistrement): void {
  const clubs = new Map(entrees(brut, 'challenges').map((challenge) => [challenge.id, challenge.clubId]));
  const membres = new Set(entrees(brut, 'clubMembres').map((m) => `${String(m.clubId)} ${String(m.usagerId)}`));
  garder(brut, 'challengeParticipants', (participant) => {
    const clubId = clubs.get(participant.challengeId);
    return typeof clubId !== 'string' || membres.has(`${clubId} ${String(participant.usagerId)}`);
  });
}

/**
 * Complète un fichier écrit avant l'ajout de champs : adresse non vérifiée, courriels en français, pays inconnu et
 * âge minimal de 14 ans, aucun changement d'adresse en cours, aucune fréquence cardiaque, signalement fermé à sa date
 * de création, décision de modération sans mesure sur un profil, accord donné sur le texte français. L'application et
 * l'outil de migration lisent ainsi les mêmes valeurs.
 */
export function completerDonnees(d: Donnees): Donnees {
  reprendreAncienFichier(d as unknown as Enregistrement);
  for (const usager of d.usagers) {
    const brut = usager as Partial<UsagerStocke> & UsagerStocke;
    brut.courrielVerifieLe ??= null;
    brut.langue ??= 'fr';
    // Conformité (C1) : un compte créé avant le choix du pays a confirmé avoir 14 ans ou plus.
    brut.pays ??= null;
    brut.ageMinimum ??= AGE_COMPTES_ANTERIEURS;
    // Changement d'adresse (migration 0005) : aucune demande en cours.
    brut.courrielEnAttente ??= null;
    brut.courrielEnAttenteLe ??= null;
    // Second facteur (migration 0009) : aucun secret tant qu'il n'a pas été préparé.
    brut.secondFacteurSecret ??= null;
    brut.secondFacteurCodes ??= null;
    brut.secondFacteurActiveLe ??= null;
    brut.secondFacteurDernierPas ??= null;
    brut.prenom ??= '';
  }
  d.clubs ??= [];
  d.clubMembres ??= [];
  d.challenges ??= [];
  d.challengeParticipants ??= [];
  d.evenementsSportifs ??= [];
  d.evenementParticipants ??= [];
  for (const courriel of d.courriels ?? []) {
    const brut = courriel as Partial<CourrielStocke> & CourrielStocke;
    brut.destinataire ??= null;
    brut.avisId ??= null;
  }
  for (const jeton of d.jetons ?? []) {
    const brut = jeton as Partial<JetonStocke> & JetonStocke;
    brut.courrielARetablir ??= null;
  }
  for (const sortie of d.sorties) {
    const brut = sortie as Partial<SortieStockee> & SortieStockee;
    brut.fcMoyenne ??= null;
    brut.fcMax ??= null;
    brut.ressenti ??= '';
    brut.rpe ??= null;
    brut.traceGps ??= null;
    brut.traceMasquee ??= false;
    brut.cadenceMoyenne ??= null;
    brut.empreinteFichier ??= null;
    brut.tours ??= null;
    brut.passages ??= null;
    // Socle des sorties (migration 0021) : journal de course, sans heure de départ ni terrain connus.
    brut.debutLe ??= null;
    brut.fuseau ??= null;
    brut.sport ??= 'course';
    brut.terrain ??= null;
    brut.sourceExterne ??= null;
    brut.identifiantExterne ??= null;
    // Connecteurs (migration 0022).
    brut.versionSource ??= null;
    brut.chiffresCorriges ??= false;
    brut.distincte ??= false;
  }
  rattacherAuxSuivis(d);
  for (const alerte of d.alertesSuivi ?? []) {
    const brut = alerte as Partial<AlerteSuiviStockee> & AlerteSuiviStockee;
    brut.motifDecision ??= null;
  }
  d.profils ??= [];
  d.abonnements ??= [];
  for (const abonnement of d.abonnements) {
    const brut = abonnement as AbonnementStocke;
    brut.forfait ??= brut.statut === 'aucun' ? 'free' : 'human-coach';
  }
  d.evenementsPaiement ??= [];
  d.messagesCoach ??= [];
  d.synthesesHebdo ??= [];
  d.alertesSuivi ??= [];
  d.preferencesRappels ??= [];
  d.rappelsEnvoyes ??= [];
  d.bilansRecuperation ??= [];
  for (const signalement of d.signalements) {
    // Modération (C2) : la date de fermeture n'était pas gardée ; la date du signalement la remplace, comme dans la
    // migration 0004.
    const brut = signalement as Partial<SignalementStocke> & SignalementStocke;
    brut.fermeLe ??= brut.statut === 'ouvert' ? null : brut.creeLe;
  }
  for (const consentement of d.consentements ?? []) {
    // Langue du texte lu (migration 0018) : seul le texte français était présenté avant.
    const brut = consentement as Partial<ConsentementStocke> & ConsentementStocke;
    brut.langue ??= 'fr';
    brut.causeFin ??= null;
  }
  for (const decision of d.decisions ?? []) {
    // Mesures sur un profil (migration 0007) : une décision antérieure visait une sortie ou un commentaire.
    const brut = decision as Partial<DecisionStockee> & DecisionStockee;
    brut.pseudoRemplace ??= false;
    brut.ancienPseudo ??= '';
    brut.pseudoAttribue ??= '';
    brut.presentationRetiree ??= false;
    brut.anciennePresentation ??= '';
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
    decisions: [],
    avisIncidents: [],
    profils: [],
    abonnements: [],
    evenementsPaiement: [],
    messagesCoach: [],
    synthesesHebdo: [],
    alertesSuivi: [],
    preferencesRappels: [],
    rappelsEnvoyes: [],
    bilansRecuperation: [],
    clubs: [],
    clubMembres: [],
    challenges: [],
    challengeParticipants: [],
    evenementsSportifs: [],
    evenementParticipants: [],
    campagnes: [],
    campagneRegles: [],
    campagnePeriodes: [],
    campagneInscriptions: [],
    campagneContributions: [],
    campagneCompteurs: [],
    campagneAdmissibilites: [],
    connexions: [],
    receptions: [],
    sortiesEcartees: [],
    clubInvitations: [],
    clubExclusions: [],
    clubPublications: [],
    avis: [],
    preferencesAvis: [],
    marques: [],
    marqueAcces: [],
    partenariats: [],
    lots: [],
    avantages: [],
    codesRemis: [],
    demandesPartenariat: [],
    concours: [],
    concoursValidations: [],
    tirages: [],
    gagnants: [],
    labProfils: [],
    labMesures: [],
    labPrevus: [],
    labCourses: [],
    labTests: [],
    labSelection: [],
    labAvis: [],
    labConditions: [],
    labComparaisons: [],
    labRapports: [],
    labRapportsPartages: [],
    coachEchanges: [],
    partagesSuivi: [],
    chaussures: [],
    sortiesChaussures: [],
    revocations: [],
    objectifsCourse: [],
    stages: [],
    stageJours: [],
    stageInterets: [],
    academieEssais: [],
    organisations: [],
    organisationMembres: [],
    organisationInvitations: [],
    organisationGestes: [],
    ajustementsAllure: [],
    referencesAllure: [],
    strategiesCourse: [],
    repetitionsCourse: [],
    facturesAbonnement: [],
    remboursementsAbonnement: [],
    relancesPaiement: [],
  };
}
