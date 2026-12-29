/**
 * Accès d'un coach au Performance Lab d'une personne (docs/performance-lab.md). Fonctions pures.
 *
 * La personne choisit les rubriques, le but et la durée. Rien n'est ouvert par défaut : être suivi par un coach ne lui
 * montre ni mesure, ni test. Un accès prend fin à sa date, à la fin du suivi, ou dès que la personne le ferme.
 */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { echec, reussi, type ErreurChamp, type Resultat } from './validation';

export const RUBRIQUES_LAB = ['profil', 'mesures', 'tests', 'comparaisons', 'rapports'] as const;
export type RubriqueLab = (typeof RUBRIQUES_LAB)[number];

/** Rubriques qui montrent des données de santé : elles demandent l'accord « performance-lab ». */
export const RUBRIQUES_SANTE: readonly RubriqueLab[] = ['mesures', 'tests'];

export const BUTS_ACCES = ['suivi', 'course', 'bilan'] as const;
export type ButAcces = (typeof BUTS_ACCES)[number];

export const DUREES_ACCES = [1, 3, 6, 12] as const;
export type DureeAcces = (typeof DUREES_ACCES)[number];

export const ROLES_ACCES = ['coach'] as const;
export type RoleAcces = (typeof ROLES_ACCES)[number];

export interface AccesLab extends Record<RubriqueLab, boolean> {
  but: ButAcces;
  /** Dernier jour, compris. */
  jusquau: string;
  ouvertLe: string;
  derniereLecture: string | null;
  fermeLe: string | null;
}

export function accesOuvert({ fermeLe, jusquau }: Pick<AccesLab, 'fermeLe' | 'jusquau'>, aujourdhui: string): boolean {
  return fermeLe === null && aujourdhui <= jusquau;
}

export function rubriquesOuvertes(acces: Readonly<Record<RubriqueLab, boolean>>): RubriqueLab[] {
  return RUBRIQUES_LAB.filter((rubrique) => acces[rubrique]);
}

/** Même jour, `mois` plus tard ; le dernier du mois quand ce jour n'y existe pas. */
export function finDAcces(aujourdhui: string, mois: number): string {
  const [annee, m, jour] = aujourdhui.split('-').map(Number) as [number, number, number];
  const dernier = new Date(Date.UTC(annee, m - 1 + mois + 1, 0)).getUTCDate();
  return new Date(Date.UTC(annee, m - 1 + mois, Math.min(jour, dernier))).toISOString().slice(0, 10);
}

export interface AccesDemande {
  rubriques: RubriqueLab[];
  but: ButAcces;
  mois: DureeAcces;
}

export function validerAcces(
  saisie: { rubriques: readonly string[]; but: string; mois: string },
  langue: Locale,
): Resultat<AccesDemande> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const rubriques = RUBRIQUES_LAB.filter((rubrique) => saisie.rubriques.includes(rubrique));
  if (rubriques.length === 0) erreurs.push({ champ: 'rubriques', message: t('lab.errors.section') });
  const but = BUTS_ACCES.find((possible) => possible === saisie.but);
  if (!but) erreurs.push({ champ: 'but', message: t('lab.errors.purpose') });
  const mois = DUREES_ACCES.find((possible) => String(possible) === saisie.mois.trim());
  if (!mois) erreurs.push({ champ: 'mois', message: t('lab.errors.months') });
  return erreurs.length > 0 || !but || !mois ? echec(erreurs) : reussi({ rubriques, but, mois });
}
