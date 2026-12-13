/**
 * Dépôts : la seule porte d'accès aux données (lot A, A2).
 *
 * Les règles métier (lib/serveur/*.ts) ne connaissent que ces interfaces. Deux adaptateurs les implémentent :
 * - json.ts : le fichier JSON historique (RUNAX_DATA_DIR), par défaut, et pour revenir en arrière ;
 * - postgres.ts : PostgreSQL, avec contraintes et verrous de ligne.
 *
 * Conventions communes aux deux adaptateurs :
 * - les listes sont rendues dans l'ordre d'insertion ; les tris d'affichage restent dans les règles métier ;
 * - un objet rendu est une copie : le modifier ne change rien tant qu'une méthode d'écriture n'est pas appelée ;
 * - `verrouiller` pose un verrou d'écriture sur la ligne jusqu'à la fin de la transaction (PostgreSQL). Le fichier
 *   JSON n'en a pas besoin : ses transactions passent une à une.
 */

import type { EvenementAudit } from '@/lib/domain/audit';
import type {
  AffectationStockee,
  BlocageStocke,
  CoachStocke,
  CommentaireStocke,
  PlanStocke,
  ProgrammeStocke,
  SessionStockee,
  SignalementStocke,
  SortieStockee,
  UsagerStocke,
} from '../modele';

export interface OptionsLecture {
  /** Verrouille la ligne lue jusqu'à la fin de la transaction (sans effet hors transaction et en JSON). */
  verrouiller?: boolean;
}

export type ChampsProfil = Pick<UsagerStocke, 'pseudo' | 'pseudoNormalise' | 'biographie' | 'profilPublic'>;
export type ChampsSortie = Pick<
  SortieStockee,
  'date' | 'type' | 'titre' | 'distanceM' | 'dureeS' | 'deniveleM' | 'notes' | 'modifieLe'
>;
export type ChampsAffectation = Partial<Pick<AffectationStockee, 'statut' | 'repondueLe' | 'termineeLe'>>;
export type ChampsProgrammeStocke = Partial<
  Pick<ProgrammeStocke, 'titre' | 'contenu' | 'statut' | 'modifieLe' | 'publieLe'>
>;

export interface CiblesSupprimees {
  membres?: readonly string[];
  sorties?: readonly string[];
  commentaires?: readonly string[];
}

export interface DepotUsagers {
  parId(id: string, options?: OptionsLecture): Promise<UsagerStocke | null>;
  parIds(ids: readonly string[]): Promise<UsagerStocke[]>;
  parCourriel(courriel: string): Promise<UsagerStocke | null>;
  parPseudoNormalise(pseudoNormalise: string): Promise<UsagerStocke | null>;
  /** Faux si le compte n'existe pas. */
  verrouiller(id: string): Promise<boolean>;
  /** Lève ErreurConflit si le courriel ou le pseudo est déjà pris (course entre deux inscriptions). */
  inserer(usager: UsagerStocke): Promise<void>;
  /** Lève ErreurConflit si le pseudo est déjà pris. */
  modifierProfil(id: string, champs: ChampsProfil): Promise<void>;
  supprimer(id: string): Promise<void>;
}

export interface DepotSessions {
  parEmpreinte(empreinte: string): Promise<SessionStockee | null>;
  inserer(session: SessionStockee): Promise<void>;
  supprimerParEmpreinte(empreinte: string): Promise<void>;
  /** Retire les sessions dont l'expiration est passée (expireLe <= maintenant). */
  supprimerExpirees(maintenant: Date): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

/** Les sorties sont rendues complètes : bravos (identifiants) et commentaires, dans l'ordre d'ajout. */
export interface DepotSorties {
  parId(id: string, options?: OptionsLecture): Promise<SortieStockee | null>;
  parIds(ids: readonly string[]): Promise<SortieStockee[]>;
  deAuteur(auteurId: string): Promise<SortieStockee[]>;
  /** Sorties partagées avec les membres et non masquées : les seules qui peuvent entrer dans le fil. */
  partagees(): Promise<SortieStockee[]>;
  /** Sorties qui portent au moins un commentaire de cette personne, quel que soit leur auteur. */
  commenteesPar(usagerId: string): Promise<SortieStockee[]>;
  /** Sorties saluées par cette personne. */
  salueesPar(usagerId: string): Promise<SortieStockee[]>;
  inserer(sortie: SortieStockee): Promise<void>;
  modifier(id: string, champs: ChampsSortie): Promise<void>;
  definirPartage(id: string, partage: SortieStockee['partage'], partageLe: string | null): Promise<void>;
  definirMasquee(id: string, masquee: boolean): Promise<void>;
  supprimer(id: string): Promise<void>;
  supprimerDeAuteur(auteurId: string): Promise<void>;
  ajouterBravo(sortieId: string, usagerId: string): Promise<void>;
  retirerBravo(sortieId: string, usagerId: string): Promise<void>;
  ajouterCommentaire(sortieId: string, commentaire: CommentaireStocke): Promise<void>;
  supprimerCommentaire(sortieId: string, commentaireId: string): Promise<void>;
  definirCommentaireMasque(sortieId: string, commentaireId: string, masque: boolean): Promise<void>;
  /** Retire les bravos et les commentaires de cette personne, sur toutes les sorties. */
  retirerReactionsDe(usagerId: string): Promise<void>;
}

export interface DepotBlocages {
  deAuteur(auteurId: string): Promise<BlocageStocke[]>;
  /** Blocages où la personne est auteur ou cible : les seuls qui comptent pour ce qu'elle voit. */
  impliquant(usagerId: string): Promise<BlocageStocke[]>;
  existe(auteurId: string, cibleId: string): Promise<boolean>;
  /** Sans effet si le blocage existe déjà. */
  inserer(blocage: BlocageStocke): Promise<void>;
  supprimer(auteurId: string, cibleId: string): Promise<void>;
  supprimerImpliquant(usagerId: string): Promise<void>;
}

export interface DepotSignalements {
  tous(): Promise<SignalementStocke[]>;
  parId(id: string, options?: OptionsLecture): Promise<SignalementStocke | null>;
  envoyesPar(usagerId: string): Promise<SignalementStocke[]>;
  /** Parmi ces sorties, celles qui, elles-mêmes ou par un de leurs commentaires, ont un signalement ouvert. */
  sortiesSignalees(sortieIds: readonly string[]): Promise<Set<string>>;
  /**
   * Ajoute le signalement, sauf si la même personne a déjà un signalement ouvert sur la même cible.
   * Renvoie faux dans ce cas, sans rien écrire.
   */
  insererSiNouveau(signalement: SignalementStocke): Promise<boolean>;
  definirStatut(id: string, statut: SignalementStocke['statut']): Promise<void>;
  marquerCiblesSupprimees(cibles: CiblesSupprimees): Promise<void>;
  supprimerEnvoyesPar(usagerId: string): Promise<void>;
}

export interface DepotAudit {
  inserer(evenement: EvenementAudit): Promise<void>;
  /** Du plus récent au plus ancien ; à horodatage égal, le dernier ajouté d'abord. */
  recents(limite: number): Promise<EvenementAudit[]>;
}

export interface DepotPlans {
  de(usagerId: string): Promise<PlanStocke[]>;
  parIdDe(usagerId: string, planId: string): Promise<PlanStocke | null>;
  compterDe(usagerId: string): Promise<number>;
  inserer(plan: PlanStocke): Promise<void>;
  modifier(id: string, champs: Pick<PlanStocke, 'titre' | 'plan'>): Promise<void>;
  supprimer(id: string): Promise<void>;
  supprimerDe(usagerId: string): Promise<void>;
}

export interface DepotCoachs {
  parUsager(usagerId: string): Promise<CoachStocke | null>;
  tous(): Promise<CoachStocke[]>;
  /** Faux, sans rien écrire, si le compte a déjà le rôle. */
  inserer(coach: CoachStocke): Promise<boolean>;
  supprimer(usagerId: string): Promise<void>;
}

export interface DepotAffectations {
  parId(id: string, options?: OptionsLecture): Promise<AffectationStockee | null>;
  toutes(): Promise<AffectationStockee[]>;
  deAthlete(athleteId: string): Promise<AffectationStockee[]>;
  deCoach(coachId: string): Promise<AffectationStockee[]>;
  impliquant(usagerId: string): Promise<AffectationStockee[]>;
  /** Lève ErreurConflit si l'athlète a déjà une affectation proposée ou active. */
  inserer(affectation: AffectationStockee): Promise<void>;
  modifier(id: string, champs: ChampsAffectation): Promise<void>;
  supprimerImpliquant(usagerId: string): Promise<void>;
}

export interface DepotProgrammes {
  parId(id: string, options?: OptionsLecture): Promise<ProgrammeStocke | null>;
  dePaire(coachId: string, athleteId: string): Promise<ProgrammeStocke[]>;
  pourAthlete(athleteId: string): Promise<ProgrammeStocke[]>;
  deCoach(coachId: string): Promise<ProgrammeStocke[]>;
  impliquant(usagerId: string): Promise<ProgrammeStocke[]>;
  inserer(programme: ProgrammeStocke): Promise<void>;
  modifier(id: string, champs: ChampsProgrammeStocke): Promise<void>;
  /** Archive les programmes publiés de cette paire coach-athlète, à cet instant. */
  archiverPubliesDePaire(coachId: string, athleteId: string, instant: string): Promise<void>;
  supprimerImpliquant(usagerId: string): Promise<void>;
}

export interface Depots {
  usagers: DepotUsagers;
  sessions: DepotSessions;
  sorties: DepotSorties;
  blocages: DepotBlocages;
  signalements: DepotSignalements;
  audit: DepotAudit;
  plans: DepotPlans;
  coachs: DepotCoachs;
  affectations: DepotAffectations;
  programmes: DepotProgrammes;
}

export interface Stockage {
  readonly type: 'json' | 'postgres';
  /** Lecture cohérente : toutes les lectures de l'action voient le même état des données. */
  lire<T>(action: (depots: Depots) => Promise<T>): Promise<T>;
  /** Unité de travail : tout est écrit, ou rien. Une exception annule l'ensemble. */
  transaction<T>(action: (depots: Depots) => Promise<T>): Promise<T>;
  /** Libère les connexions (PostgreSQL). Sans effet en JSON. */
  fermer(): Promise<void>;
}

/** Options communes des règles métier : un stockage et une date peuvent être fournis par les tests. */
export interface OptionsStockage {
  stockage?: Stockage;
  maintenant?: Date;
}

/** Conflit d'unicité détecté par la base (deux écritures simultanées). Les règles métier le traduisent. */
export class ErreurConflit extends Error {
  readonly contrainte: string;

  constructor(contrainte: string) {
    super(`Conflit d'unicité (${contrainte}).`);
    this.name = 'ErreurConflit';
    this.contrainte = contrainte;
  }
}
