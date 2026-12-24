/**
 * Lignes des tables décrites (./depots/decrites.ts) : une interface par table, et la liste de toutes les tables. Une
 * table ajoutée ici sans description ne compile pas.
 */
import type { StatutCampagne } from '@/lib/domain/campagnes';
import type { FournisseurConnecteur, GesteSource, RaisonReception, StatutReception } from '@/lib/domain/connecteurs';
import type { RaisonExclusion, StatutContribution } from '@/lib/domain/contributions';
import type { Locale } from '@/lib/i18n/locales';

/** Challenge collectif de l'équipe. Textes dans les deux langues ; dates civiles dans son fuseau. */
export interface CampagneStockee {
  id: string;
  /** Adresse lisible : /challenges/[slug]. */
  slug: string;
  statut: StatutCampagne;
  /** Exemple servant à essayer la plateforme : dit sur la page, hors des indicateurs. */
  demonstration: boolean;
  titreFr: string;
  titreEn: string;
  accrocheFr: string;
  accrocheEn: string;
  descriptionFr: string;
  descriptionEn: string;
  debut: string;
  fin: string;
  fuseau: string;
  /** Objectif commun, en mètres ; null sans objectif. */
  objectifM: number | null;
  /** Personne de l'équipe qui l'a créé ; null si son compte n'existe plus. */
  creeParId: string | null;
  creeLe: string;
  modifieLe: string;
  publieeLe: string | null;
  archiveeLe: string | null;
}

/** Version du règlement. Elle s'applique aux sorties faites à partir de `effetLe`. */
export interface ReglesCampagneStockees {
  campagneId: string;
  version: number;
  effetLe: string;
  /** Paramètres appliqués (ReglesCampagne, lib/domain/campagnes.ts). */
  contenu: object;
  /** Ce qui change par rapport à la version d'avant ; vide pour la première. */
  resumeFr: string;
  resumeEn: string;
  creeLe: string;
}

/** Semaine d'un challenge. Ses totaux sont figés à la clôture : des sommes, sans personne. */
export interface PeriodeCampagneStockee {
  id: string;
  campagneId: string;
  numero: number;
  debut: string;
  fin: string;
  etat: 'ouverte' | 'close';
  closeLe: string | null;
  metres: number | null;
  activites: number | null;
  participants: number | null;
  admissibles: number | null;
}

/** Inscription : une ligne par personne et par challenge, gardée après un départ pour ne pas s'inscrire deux fois. */
export interface InscriptionCampagneStockee {
  campagneId: string;
  usagerId: string;
  /** Première inscription : un retour ne la change pas. */
  inscritLe: string;
  statut: 'active' | 'quittee';
  quitteeLe: string | null;
  /** Version et langue du règlement lu à l'inscription. */
  versionRegles: number;
  langue: Locale;
}

/** Registre : une ligne par challenge et par sortie, comptée ou exclue avec sa raison. */
export interface ContributionStockee {
  campagneId: string;
  sortieId: string;
  usagerId: string;
  /** Semaine de la sortie ; null hors de la période du challenge. */
  periodeId: string | null;
  statut: StatutContribution;
  raison: RaisonExclusion | null;
  /** Mètres comptés : 0 pour une sortie exclue. */
  metres: number;
  versionRegles: number;
  /** Nombre de fois où la ligne a changé, à partir de 1. */
  revision: number;
  calculeeLe: string;
}

/** Somme affichée : recalculée depuis le registre et les semaines closes, jamais ajoutée au fil de l'eau. */
export interface CompteurCampagneStocke {
  campagneId: string;
  metres: number;
  activites: number;
  participants: number;
  calculeLe: string;
}

/** Liste figée d'une semaine close : qui avait au moins une sortie comptée, et sinon pourquoi. */
export interface AdmissibiliteStockee {
  periodeId: string;
  usagerId: string;
  admissible: boolean;
  raison: RaisonExclusion | 'aucune-sortie' | null;
  versionRegles: number;
  figeeLe: string;
}

/** Autorisation donnée à un fournisseur d'envoyer les activités d'une personne : une ligne par personne et fournisseur. */
export interface ConnexionStockee {
  usagerId: string;
  fournisseur: FournisseurConnecteur;
  /** Compte de la personne chez le fournisseur ; relié à une seule personne à la fois. */
  compteExterne: string;
  statut: 'active' | 'retiree';
  ouverteLe: string;
  retireeLe: string | null;
  /** Retirée ici par la personne, ou chez le fournisseur. */
  retireePar: 'personne' | 'source' | null;
  /** Dernier message traité ; null si aucun n'est arrivé. */
  dernierMessageLe: string | null;
}

/** Message reçu d'un connecteur : une ligne par événement, quel que soit le nombre d'envois. */
export interface ReceptionStockee {
  id: string;
  fournisseur: FournisseurConnecteur;
  evenementId: string;
  /** Null quand le compte n'est relié à personne. */
  usagerId: string | null;
  geste: GesteSource;
  /** Instant du changement chez le fournisseur. */
  emisLe: string;
  /** Activité décrite par le message, effacée dès qu'il est traité. */
  contenu: object | null;
  statut: StatutReception;
  raison: RaisonReception | null;
  essais: number;
  prochainEssaiLe: string | null;
  recueLe: string;
  traiteeLe: string | null;
}

/** Activité d'un connecteur à ne pas remettre au journal. */
export interface SortieEcarteeStockee {
  usagerId: string;
  fournisseur: FournisseurConnecteur;
  identifiant: string;
  /** Supprimée ici par la personne : définitif. Par la source : seulement pour les messages d'avant. */
  par: 'personne' | 'source';
  ecarteeLe: string;
}

/** Toutes les tables décrites, dans l'ordre d'import : une table ne désigne que des tables d'avant elle. */
export interface LignesDecrites {
  campagnes: CampagneStockee;
  campagneRegles: ReglesCampagneStockees;
  campagnePeriodes: PeriodeCampagneStockee;
  campagneInscriptions: InscriptionCampagneStockee;
  campagneContributions: ContributionStockee;
  campagneCompteurs: CompteurCampagneStocke;
  campagneAdmissibilites: AdmissibiliteStockee;
  connexions: ConnexionStockee;
  receptions: ReceptionStockee;
  sortiesEcartees: SortieEcarteeStockee;
}

export type NomDecrit = keyof LignesDecrites;

/** Les mêmes, en collections du fichier JSON. Absentes des fichiers écrits avant leur ajout : lues comme vides. */
export type CollectionsDecrites = { [K in NomDecrit]?: LignesDecrites[K][] };
