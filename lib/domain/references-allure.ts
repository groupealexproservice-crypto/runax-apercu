/**
 * Allure de référence : la performance dont se tirent les allures d'entraînement d'une personne. Une sortie du journal ne la
 * change jamais d'elle-même : elle est proposée, la personne l'adopte, et chaque version se garde pour y revenir. Pendant un
 * suivi, une référence plus rapide attend l'accord du coach. Fonctions pures.
 */
import { equivalent10km, type Performance } from './allures';

export const STATUTS_REFERENCE = ['a-valider', 'en-vigueur', 'remplacee', 'refusee'] as const;
export type StatutReference = (typeof STATUTS_REFERENCE)[number];
/** Choisie dans le journal, ou reprise d'une version d'avant. */
export const ORIGINES_REFERENCE = ['journal', 'retour'] as const;
export type OrigineReference = (typeof ORIGINES_REFERENCE)[number];

export interface PerformanceDatee extends Performance {
  /** Jour de la sortie, AAAA-MM-JJ. */
  date: string;
}

export interface VersionReference extends PerformanceDatee {
  id: string;
  version: number;
  statut: StatutReference;
  origine: OrigineReference;
  /** Null : la sortie n'est plus au journal. Sa distance et son temps restent, pour ne changer aucune allure en silence. */
  sortieId: string | null;
  demandeeLe: string;
  decideeLe: string | null;
}

/** Une performance du journal que la personne peut adopter. */
export interface ChoixReference extends PerformanceDatee {
  sortieId: string;
  titre: string;
}

export interface ReferenceDuCompte {
  /** Ce que la page montre, à renvoyer avec un choix. */
  vu: string;
  enVigueur: VersionReference | null;
  /** Demande faite au coach. `suiviTermine` : plus personne ne peut l'accepter. */
  attente: (VersionReference & { suiviTermine: boolean }) | null;
  choix: ChoixReference[];
  /** La meilleure performance du journal, si elle est plus rapide que la référence en vigueur. */
  plusRapide: ChoixReference | null;
  /** Un suivi est en cours : une référence plus rapide attend l'accord du coach. */
  coach: boolean;
  /** Toutes les versions, de la plus récente à la plus ancienne. */
  historique: VersionReference[];
}

/** Ce que le coach lit d'une demande : la performance, et celle en vigueur. */
export interface DemandeReference {
  id: string;
  demandee: PerformanceDatee;
  enVigueur: PerformanceDatee | null;
}

const CHOIX_PAR_LISTE = 5;

/** Vrai si `a` est plus rapide que `b`, à distance égale. */
export function plusRapideQue(a: Performance, b: Performance): boolean {
  return equivalent10km(a) < equivalent10km(b);
}

/** Les meilleures performances d'abord, puis les plus récentes, chacune une fois. */
export function choixDuJournal<P extends { date: string }>(performances: readonly P[]): P[] {
  const recentes = [...performances].sort((a, b) => b.date.localeCompare(a.date));
  return [...new Set([...performances.slice(0, CHOIX_PAR_LISTE), ...recentes.slice(0, CHOIX_PAR_LISTE)])];
}
