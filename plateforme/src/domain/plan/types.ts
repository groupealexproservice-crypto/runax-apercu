import type { DateIso, Jour } from '../dates';
import type { DefinitionSeance } from '../intervalles';

export type DisciplinePlan = 'piste' | 'route' | 'trail';
export type NiveauPlan = 'debuter' | 'progresser' | 'performer';
export type ObjectifId =
  | '1500m'
  | '3000m-steeple'
  | '5000m'
  | '5km'
  | '10km'
  | 'semi'
  | 'marathon'
  | 'trail-court'
  | 'trail-long';

/** Réponses du questionnaire. Aucune donnée de santé n'est demandée. */
export interface Reponses {
  discipline: DisciplinePlan;
  objectif: ObjectifId;
  niveau: NiveauPlan;
  /** Temps récent facultatif, pour estimer des allures. */
  tempsRecent?: { distanceM: number; secondes: number } | undefined;
  seancesParSemaine: number;
  joursDisponibles: Jour[];
  jourSortieLongue: Jour;
  /** Reprise après une pause ou une blessure guérie : pas d'intensité au début. */
  reprise: boolean;
  /** Pas d'accès à une piste : les séances de piste se font sur terrain plat. */
  sansPiste: boolean;
  /** Lundi de la première semaine. */
  debut: DateIso;
}

export type Phase = 'fondation' | 'developpement' | 'specifique' | 'affutage';
export type TypeSeance =
  | 'footing'
  | 'sortie-longue'
  | 'fartlek'
  | 'cotes'
  | 'intervalles'
  | 'seuil'
  | 'allure-specifique'
  | 'rappel';
export type EtatSeance = 'prevue' | 'faite' | 'manquee' | 'reportee';
export type Role = 'longue' | 'cle1' | 'cle2' | 'footing';

export interface SeancePlan {
  id: string;
  semaine: number;
  date: DateIso;
  role: Role;
  type: TypeSeance;
  titre: string;
  dureeMin: number;
  blocs: string[];
  intensite: string;
  /** Séance d'intervalles prête pour le minuteur. */
  minuteur?: DefinitionSeance | undefined;
  etat: EtatSeance;
  /** Explications lisibles : « Pourquoi cette séance ? » */
  pourquoi: string[];
}

export interface SemainePlan {
  index: number;
  debut: DateIso;
  phase: Phase;
  allegee: boolean;
  seances: SeancePlan[];
}

export interface EntreeJournal {
  date: DateIso;
  texte: string;
}

export interface Plan {
  version: 1;
  id: string;
  creeLe: DateIso;
  reponses: Reponses;
  semaines: SemainePlan[];
  /** Ajustements en cours, recalculés à partir des séances faites ou manquées. */
  ajustements: string[];
  /** Changements demandés (jours, objectif), du plus ancien au plus récent. */
  journal: EntreeJournal[];
  /** Séances d'un plan précédent, gardées pour l'historique. */
  historique: SeancePlan[];
  /** Tout plan généré est un exemple à valider par un entraîneur. */
  exemple: true;
}
