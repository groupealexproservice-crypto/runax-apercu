/**
 * Contributions à un challenge collectif : ce que chaque sortie d'une personne apporte au total, ou pourquoi elle
 * n'apporte rien. Fonction pure et rejouable : les mêmes sorties et le même règlement donnent toujours le même registre.
 */
import { versionEnVigueur, type PeriodeCampagne, type ReglesCampagne } from './campagnes';
import { doublonsParmi } from './doublons';
import { jourDans } from './fuseaux';
import type { OrigineSortie, SportSortie, TerrainSortie } from './sorties';

export const STATUTS_CONTRIBUTION = ['comptee', 'exclue'] as const;
export type StatutContribution = (typeof STATUTS_CONTRIBUTION)[number];

export const RAISONS_EXCLUSION = [
  'hors-periode',
  'avant-inscription',
  'sport',
  'terrain',
  'saisie-manuelle',
  'distance',
  'a-verifier',
  'doublon',
  'plafond',
  'semaine-close',
  'masquee',
  'origine',
] as const;
export type RaisonExclusion = (typeof RAISONS_EXCLUSION)[number];

/** Ce qu'il faut savoir d'une sortie pour la juger : ni titre, ni notes, ni tracé. */
export interface SortieEvaluable {
  id: string;
  date: string;
  debutLe: string | null;
  distanceM: number;
  dureeS: number;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  origine: OrigineSortie;
  masquee: boolean;
  distincte: boolean;
  empreinteFichier: string | null;
  creeLe: string;
}

export interface SemaineEvaluee {
  id: string;
  debut: string;
  fin: string;
  close: boolean;
}

export interface ContexteEvaluation {
  periode: PeriodeCampagne;
  semaines: readonly SemaineEvaluee[];
  versions: readonly { version: number; effetLe: string; regles: ReglesCampagne }[];
  /** Instant de la première inscription. */
  inscritLe: string;
}

export interface Evaluation {
  sortieId: string;
  periodeId: string | null;
  statut: StatutContribution;
  raison: RaisonExclusion | null;
  metres: number;
  versionRegles: number;
}

/** Secondes par kilomètre en dessous desquelles une sortie est plus rapide que les records du monde de sa distance. */
const ALLURES_PLANCHER = [
  { aPartirDeM: 42_000, sKm: 168 },
  { aPartirDeM: 10_000, sKm: 155 },
  { aPartirDeM: 0, sKm: 130 },
] as const;

export function allureInvraisemblable(distanceM: number, dureeS: number): boolean {
  if (distanceM <= 0 || dureeS <= 0) return true;
  const plancher = ALLURES_PLANCHER.find((a) => distanceM >= a.aPartirDeM)?.sKm ?? 0;
  return (dureeS * 1000) / distanceM < plancher;
}

/** Jour d'une sortie pour un challenge : celui de son fuseau si l'heure est connue, sinon la date écrite. */
export function jourDeSortie(sortie: { date: string; debutLe: string | null }, fuseau: string): string {
  return sortie.debutLe === null ? sortie.date : jourDans(sortie.debutLe, fuseau);
}

function raisonDirecte(
  sortie: SortieEvaluable,
  jour: string,
  regles: ReglesCampagne,
  contexte: ContexteEvaluation,
): RaisonExclusion | null {
  const { periode } = contexte;
  if (sortie.masquee) return 'masquee';
  if (sortie.origine === 'strava') return 'origine';
  if (jour < periode.debut || jour > periode.fin) return 'hors-periode';
  if (!regles.sports.includes(sortie.sport)) return 'sport';
  if (regles.depuis === 'inscription' && jour < jourDans(contexte.inscritLe, periode.fuseau)) {
    return 'avant-inscription';
  }
  if (regles.terrains.length > 0 && (sortie.terrain === null || !regles.terrains.includes(sortie.terrain))) {
    return 'terrain';
  }
  if (!regles.saisieManuelle && sortie.origine === 'saisie') return 'saisie-manuelle';
  if (sortie.distanceM < regles.distanceMinM) return 'distance';
  return allureInvraisemblable(sortie.distanceM, sortie.dureeS) ? 'a-verifier' : null;
}

/**
 * Juge toutes les sorties d'une personne pour un challenge, dans l'ordre des jours. Une sortie loin de la période n'a pas
 * de ligne ; une sortie écrite à une date du challenge mais faite un autre jour, à son heure, en a une qui l'explique.
 */
export function evaluerSorties(sorties: readonly SortieEvaluable[], contexte: ContexteEvaluation): Evaluation[] {
  const { periode } = contexte;
  const dansPeriode = (jour: string) => jour >= periode.debut && jour <= periode.fin;
  const proches = sorties
    .map((sortie) => ({ sortie, jour: jourDeSortie(sortie, periode.fuseau) }))
    .filter(({ sortie, jour }) => dansPeriode(jour) || dansPeriode(sortie.date))
    .sort(
      (a, b) =>
        a.jour.localeCompare(b.jour) ||
        (a.sortie.debutLe ?? a.sortie.creeLe).localeCompare(b.sortie.debutLe ?? b.sortie.creeLe) ||
        a.sortie.id.localeCompare(b.sortie.id),
    )
    .map(({ sortie, jour }) => {
      const version = versionEnVigueur(contexte.versions, jour);
      const semaine = contexte.semaines.find((s) => jour >= s.debut && jour <= s.fin) ?? null;
      const directe = version === null ? 'hors-periode' : raisonDirecte(sortie, jour, version.regles, contexte);
      return { sortie, jour, version, semaine, raison: semaine?.close ? ('semaine-close' as const) : directe };
    });

  // Les doublons se cherchent parmi les sorties qui comptent : une sortie écartée n'en fait pas écarter une autre.
  const doublons = doublonsParmi(proches.filter((p) => p.raison === null).map((p) => p.sortie));
  const parJour = new Map<string, number>();
  return proches.map(({ sortie, jour, version, semaine, raison: directe }) => {
    let raison: RaisonExclusion | null = directe ?? (doublons.has(sortie.id) ? 'doublon' : null);
    let metres = 0;
    if (raison === null && version !== null) {
      const deja = parJour.get(jour) ?? 0;
      const plafond = version.regles.plafondJourM ?? Number.POSITIVE_INFINITY;
      metres = Math.min(Math.round(sortie.distanceM), Math.max(0, plafond - deja));
      if (metres === 0) raison = 'plafond';
      parJour.set(jour, deja + metres);
    }
    return {
      sortieId: sortie.id,
      periodeId: semaine?.id ?? null,
      statut: raison === null ? 'comptee' : 'exclue',
      raison,
      metres,
      versionRegles: version?.version ?? 1,
    };
  });
}

export interface StatutSemaine {
  periodeId: string;
  admissible: boolean;
  /** Null si la semaine est validée ; sinon pourquoi, d'après la sortie la plus proche de compter. */
  raison: RaisonExclusion | 'aucune-sortie' | null;
  metres: number;
  comptees: number;
}

/** Ordre des raisons à dire quand plusieurs sorties d'une semaine sont écartées : la plus facile à corriger d'abord. */
const PRIORITE_RAISON: readonly RaisonExclusion[] = [
  'a-verifier',
  'distance',
  'saisie-manuelle',
  'terrain',
  'semaine-close',
  'avant-inscription',
  'doublon',
  'plafond',
  'sport',
  'masquee',
  'origine',
  'hors-periode',
];

export function statutsDesSemaines(
  evaluations: readonly Pick<Evaluation, 'periodeId' | 'statut' | 'raison' | 'metres'>[],
  semaines: readonly { id: string }[],
): StatutSemaine[] {
  return semaines.map(({ id }) => {
    const siennes = evaluations.filter((e) => e.periodeId === id);
    const comptees = siennes.filter((e) => e.statut === 'comptee');
    const raisons = new Set(siennes.map((e) => e.raison));
    return {
      periodeId: id,
      admissible: comptees.length > 0,
      raison: comptees.length > 0 ? null : (PRIORITE_RAISON.find((r) => raisons.has(r)) ?? 'aucune-sortie'),
      metres: comptees.reduce((total, e) => total + e.metres, 0),
      comptees: comptees.length,
    };
  });
}
