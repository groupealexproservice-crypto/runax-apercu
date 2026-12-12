/**
 * Forme des données stockées par l'adaptateur local (un fichier JSON).
 * Ces objets ne sortent jamais tels quels vers une page : le mot de passe et les jetons restent sur le serveur.
 */

import type { EvenementAudit } from '@/lib/domain/audit';
import type { PlanEnregistre } from '@/lib/domain/plans-enregistres';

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
  };
}
