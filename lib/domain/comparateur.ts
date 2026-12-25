/**
 * Deux sorties côte à côte (Performance Lab). Fonctions pures.
 *
 * On ne lit un écart que si les deux sorties se ressemblent assez : ce qui les en empêche est toujours dit, et ce qui
 * manque pour en être sûr aussi. Sous la variation qu'un même coureur montre d'un jour à l'autre, l'écran n'annonce ni
 * progrès ni recul (sources : docs/performance-lab.md).
 */
import { uneFois, type SortieComptee } from './comptage';
import type { PassagesStockes } from './passages';
import { pausesComprises } from './qualite-donnees';
import type { SportSortie, TerrainSortie } from './sorties';

export const VENTS = ['nul', 'modere', 'fort'] as const;
export type Vent = (typeof VENTS)[number];
export const TEMPERATURE_MIN = -40;
export const TEMPERATURE_MAX = 50;
export const NOTE_COMPARAISON_MAX = 300;

export interface SortieComparee extends SortieComptee {
  id: string;
  date: string;
  type: string;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  fcMoyenne: number | null;
  rpe: number | null;
  passages: PassagesStockes | null;
  temperatureC: number | null;
  vent: Vent | null;
}

export const RAISONS_REFUS = [
  'meme-sortie',
  'sport',
  'type',
  'distance',
  'terrain',
  'denivele',
  'temperature',
  'vent',
] as const;
export type RaisonRefus = (typeof RAISONS_REFUS)[number];

export const RESERVES = ['terrain-inconnu', 'denivele-inconnu', 'temperature-inconnue', 'pauses-comprises'] as const;
export type Reserve = (typeof RESERVES)[number];

export type NiveauComparaison = 'comparables' | 'avec-reserve' | 'non-comparables';

/** Limites au-delà desquelles deux sorties ne se comparent plus. Choix du site, dits sur la page des méthodes. */
export const LIMITES = { distance: 0.1, deniveleMKm: 10, temperatureC: 8 } as const;

/** Sous ces écarts, un même coureur varie d'un jour à l'autre sans que sa forme ait changé. */
export const VARIATION_HABITUELLE = { allure: 0.02, battements: 7, effort: 2 } as const;

const PLATS: readonly (TerrainSortie | null)[] = ['piste', 'tapis'];

function comparabilite(a: SortieComparee, b: SortieComparee): { refus: RaisonRefus[]; reserves: Reserve[] } {
  if (a.id === b.id || a.doublonDe === b.id || b.doublonDe === a.id) return { refus: ['meme-sortie'], reserves: [] };
  const refus: RaisonRefus[] = [];
  const reserves: Reserve[] = [];
  if (a.sport !== b.sport) refus.push('sport');
  if (a.type !== b.type) refus.push('type');
  if (Math.abs(a.distanceM - b.distanceM) > LIMITES.distance * Math.min(a.distanceM, b.distanceM)) {
    refus.push('distance');
  }

  if (a.terrain === null || b.terrain === null) reserves.push('terrain-inconnu');
  else if (a.terrain !== b.terrain) refus.push('terrain');

  if (!(PLATS.includes(a.terrain) && PLATS.includes(b.terrain))) {
    if (a.deniveleM === null || b.deniveleM === null) reserves.push('denivele-inconnu');
    else if (Math.abs(parKm(a.deniveleM, a) - parKm(b.deniveleM, b)) > LIMITES.deniveleMKm) refus.push('denivele');
  }

  if (!(a.terrain === 'tapis' && b.terrain === 'tapis')) {
    if (a.temperatureC === null || b.temperatureC === null) reserves.push('temperature-inconnue');
    else if (Math.abs(a.temperatureC - b.temperatureC) > LIMITES.temperatureC) refus.push('temperature');
    if (a.vent !== null && b.vent !== null && (a.vent === 'fort') !== (b.vent === 'fort')) refus.push('vent');
  }

  if (pausesComprises(a) || pausesComprises(b)) reserves.push('pauses-comprises');
  return { refus, reserves };
}

function niveauDe({ refus, reserves }: { refus: RaisonRefus[]; reserves: Reserve[] }): NiveauComparaison {
  if (refus.length > 0) return 'non-comparables';
  return reserves.length > 0 ? 'avec-reserve' : 'comparables';
}

const parKm = (valeur: number, { distanceM }: { distanceM: number }) => valeur / (distanceM / 1000);
const arrondir = (valeur: number, decimales: number) => Math.round(valeur * 10 ** decimales) / 10 ** decimales;

/** Mètres parcourus à chaque battement : la distance divisée par la fréquence moyenne et la durée en minutes. */
function metresParBattement({ distanceM, dureeS, fcMoyenne }: SortieComparee): number | null {
  return fcMoyenne === null || dureeS <= 0 ? null : arrondir(distanceM / (fcMoyenne * (dureeS / 60)), 2);
}

/** Écart de la seconde moitié avec la première, en pour cent ; null sans au moins quatre kilomètres mesurés. */
function secondeMoitiePct({ passages }: SortieComparee): number | null {
  const secondes = passages?.secondes ?? [];
  if (secondes.length < 4) return null;
  const milieu = Math.floor(secondes.length / 2);
  const moyenne = (liste: readonly number[]) => liste.reduce((total, s) => total + s, 0) / liste.length;
  const premiere = moyenne(secondes.slice(0, milieu));
  return arrondir(((moyenne(secondes.slice(-milieu)) - premiere) / premiere) * 100, 1);
}

export interface EcartsSorties {
  /** Négatif : la seconde sortie est plus rapide. */
  allureSKm: number;
  allurePct: number;
  fc: number | null;
  rpe: number | null;
  /** Pour chaque sortie, dans l'ordre des dates. */
  metresParBattement: [number | null, number | null];
  secondeMoitiePct: [number | null, number | null];
}

export const CONSTATS = [
  'rien-de-net',
  'plus-vite-meme-effort',
  'plus-vite-moins-dur',
  'plus-vite-plus-dur',
  'meme-allure-moins-dur',
  'meme-allure-plus-dur',
  'plus-lent-meme-effort',
  'plus-lent-moins-dur',
  'plus-lent-plus-dur',
  'effort-contradictoire',
  'effort-inconnu',
] as const;
export type Constat = (typeof CONSTATS)[number];

type Sens = -1 | 0 | 1;
const sens = (ecart: number, seuil: number): Sens => (ecart >= seuil ? 1 : ecart <= -seuil ? -1 : 0);

function constatDe({ allurePct, fc, rpe }: EcartsSorties): Constat {
  const efforts = [
    fc === null ? null : sens(fc, VARIATION_HABITUELLE.battements),
    rpe === null ? null : sens(rpe, VARIATION_HABITUELLE.effort),
  ].filter((effort) => effort !== null);
  if (efforts.length === 0) return 'effort-inconnu';
  if (efforts.includes(1) && efforts.includes(-1)) return 'effort-contradictoire';
  const effort = efforts.includes(1) ? 'plus-dur' : efforts.includes(-1) ? 'moins-dur' : 'meme-effort';
  const allure = sens(allurePct, VARIATION_HABITUELLE.allure * 100);
  if (allure === 0) return effort === 'meme-effort' ? 'rien-de-net' : `meme-allure-${effort}`;
  return `${allure < 0 ? 'plus-vite' : 'plus-lent'}-${effort}`;
}

export interface ComparaisonSorties<T extends SortieComparee = SortieComparee> {
  avant: T;
  apres: T;
  niveau: NiveauComparaison;
  refus: RaisonRefus[];
  reserves: Reserve[];
  ecarts: EcartsSorties;
  /** Null quand les deux sorties ne se comparent pas : les écarts se lisent, aucune conclusion n'en sort. */
  constat: Constat | null;
}

/** Compare deux sorties, la plus ancienne d'abord, quel que soit l'ordre donné. */
export function comparerSorties<T extends SortieComparee>(a: T, b: T): ComparaisonSorties<T> {
  const [avant, apres] = a.date <= b.date ? [a, b] : [b, a];
  const comparable = comparabilite(avant, apres);
  const niveau = niveauDe(comparable);
  const [allureAvant, allureApres] = [parKm(avant.dureeS, avant), parKm(apres.dureeS, apres)];
  const difference = (x: number | null, y: number | null) => (x === null || y === null ? null : y - x);
  const ecarts: EcartsSorties = {
    allureSKm: Math.round(allureApres) - Math.round(allureAvant),
    allurePct: arrondir(((allureApres - allureAvant) / allureAvant) * 100, 1),
    fc: difference(avant.fcMoyenne, apres.fcMoyenne),
    rpe: difference(avant.rpe, apres.rpe),
    metresParBattement: [metresParBattement(avant), metresParBattement(apres)],
    secondeMoitiePct: [secondeMoitiePct(avant), secondeMoitiePct(apres)],
  };
  const constat = niveau === 'non-comparables' ? null : constatDe(ecarts);
  return { avant, apres, niveau, ...comparable, ecarts, constat };
}

/** Sorties du journal qu'on peut mettre à côté de celle-ci, les plus récentes d'abord. */
export function sortiesComparables<T extends SortieComparee>(
  cible: T,
  journal: readonly T[],
  limite = 20,
): { sortie: T; niveau: Exclude<NiveauComparaison, 'non-comparables'> }[] {
  return uneFois(journal)
    .flatMap((sortie) => {
      const niveau = niveauDe(comparabilite(cible, sortie));
      return niveau === 'non-comparables' ? [] : [{ sortie, niveau }];
    })
    .sort((a, b) => b.sortie.date.localeCompare(a.sortie.date))
    .slice(0, limite);
}
