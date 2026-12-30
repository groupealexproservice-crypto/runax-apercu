/**
 * Deux sorties, ou deux tests, côte à côte. Fonctions pures.
 *
 * Un écart ne se lit que si les deux se ressemblent : ce qui les en empêche est dit, et ce qui manque pour le savoir aussi.
 * Sous la variation qu'une même personne montre d'un jour à l'autre, l'écran n'annonce ni progrès ni recul. La limite de
 * distance est celle du laboratoire (analyse.ts). Sources et choix du site : docs/performance-lab.md.
 */
import { uneFois, type SortieComptee } from '@/lib/domain/comptage';
import type { SportSortie, TerrainSortie } from '@/lib/domain/sorties';
import { echec, nettoyerTexte, reussi, type Resultat } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { seancesCompatibles } from './analyse';
import { NOTE_COMPARAISON_MAX, TEMPERATURE_MAX, TEMPERATURE_MIN, VENTS, type Vent } from './comparateur-bornes';

export interface Conditions {
  temperatureC: number | null;
  vent: Vent | null;
}

export interface SortieComparee extends SortieComptee, Conditions {
  id: string;
  date: string;
  type: string;
  sport: SportSortie;
  terrain: TerrainSortie | null;
  distanceM: number;
  dureeS: number;
  deniveleM: number | null;
  rpe: number | null;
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

/** Ce qu'il faut savoir des deux sorties pour lire leur écart. */
export const MANQUES = ['terrain', 'denivele', 'temperature', 'vent', 'effort'] as const;
export type Manque = (typeof MANQUES)[number];

export type NiveauComparaison = 'comparables' | 'a-completer' | 'non-comparables';

/** Au-delà, deux sorties ne se comparent plus. Choix du site, dits sur la page. */
export const LIMITES = { deniveleMKm: 10, temperatureC: 8 } as const;

/** Sous ces écarts, une même personne varie d'un jour à l'autre sans que sa forme ait changé. */
export const VARIATION_HABITUELLE = { allurePct: 2, effort: 2 } as const;

const PLATS: readonly (TerrainSortie | null)[] = ['piste', 'tapis'];

/** Même valeur, à la tolérance que le laboratoire admet entre deux distances (analyse.ts). */
function memeValeur(x: number, y: number): boolean {
  const seance = { id: '', date: '', sport: 'course', terrain: null, type: '', dureeS: 0, doublonDe: null } as const;
  const [un, autre] = [x, y].map((distanceM) => ({ ...seance, distanceM }));
  // Dans les deux sens : 98 et 100 ne donnent pas le même rapport que 100 et 98.
  return un !== undefined && autre !== undefined && seancesCompatibles(un, autre) && seancesCompatibles(autre, un);
}

const parKm = (valeur: number, { distanceM }: { distanceM: number }) => valeur / (distanceM / 1000);
const arrondir = (valeur: number) => Math.round(valeur * 10) / 10;

function comparabilite(a: SortieComparee, b: SortieComparee): { refus: RaisonRefus[]; manques: Manque[] } {
  if (a.id === b.id || a.doublonDe === b.id || b.doublonDe === a.id) return { refus: ['meme-sortie'], manques: [] };
  const refus: RaisonRefus[] = [];
  const manques: Manque[] = [];
  if (a.sport !== b.sport) refus.push('sport');
  if (a.type !== b.type) refus.push('type');
  if (!memeValeur(a.distanceM, b.distanceM)) refus.push('distance');

  if (a.terrain === null || b.terrain === null) manques.push('terrain');
  else if (a.terrain !== b.terrain) refus.push('terrain');

  // Sur piste ou sur tapis, le dénivelé ne compte pas ; sur tapis, la température et le vent du dehors non plus.
  if (!(PLATS.includes(a.terrain) && PLATS.includes(b.terrain))) {
    if (a.deniveleM === null || b.deniveleM === null) manques.push('denivele');
    else if (Math.abs(parKm(a.deniveleM, a) - parKm(b.deniveleM, b)) > LIMITES.deniveleMKm) refus.push('denivele');
  }
  if (!(a.terrain === 'tapis' && b.terrain === 'tapis')) {
    if (a.temperatureC === null || b.temperatureC === null) manques.push('temperature');
    else if (Math.abs(a.temperatureC - b.temperatureC) > LIMITES.temperatureC) refus.push('temperature');
    if (a.vent === null || b.vent === null) manques.push('vent');
    else if ((a.vent === 'fort') !== (b.vent === 'fort')) refus.push('vent');
  }
  if (a.rpe === null || b.rpe === null) manques.push('effort');
  return { refus, manques };
}

function niveauDe({ refus, manques }: { refus: RaisonRefus[]; manques: Manque[] }): NiveauComparaison {
  if (refus.length > 0) return 'non-comparables';
  return manques.length > 0 ? 'a-completer' : 'comparables';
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
] as const;
export type Constat = (typeof CONSTATS)[number];

type Sens = -1 | 0 | 1;
const sens = (ecart: number, seuil: number): Sens => (ecart >= seuil ? 1 : ecart <= -seuil ? -1 : 0);

function constatDe(allurePct: number, effort: number): Constat {
  const allure = sens(allurePct, VARIATION_HABITUELLE.allurePct);
  const dur = sens(effort, VARIATION_HABITUELLE.effort);
  const ressenti = dur === 0 ? 'meme-effort' : dur > 0 ? 'plus-dur' : 'moins-dur';
  if (allure === 0) return ressenti === 'meme-effort' ? 'rien-de-net' : `meme-allure-${ressenti}`;
  return `${allure < 0 ? 'plus-vite' : 'plus-lent'}-${ressenti}`;
}

export interface ComparaisonSorties<T extends SortieComparee = SortieComparee> {
  avant: T;
  apres: T;
  niveau: NiveauComparaison;
  refus: RaisonRefus[];
  manques: Manque[];
  /** Null tant que les deux sorties ne se comparent pas, ou qu'il manque de quoi le savoir. Négatif : plus rapide. */
  ecart: { allureSKm: number; allurePct: number; effort: number; constat: Constat } | null;
}

/** La plus ancienne d'abord. Le même jour, l'identifiant départage : l'ordre donné à l'écran ne change jamais le résultat. */
function dansLOrdre<T extends { id: string; date: string }>(a: T, b: T): [T, T] {
  return a.date < b.date || (a.date === b.date && a.id <= b.id) ? [a, b] : [b, a];
}

/** Compare deux sorties, la plus ancienne d'abord. */
export function comparerSorties<T extends SortieComparee>(a: T, b: T): ComparaisonSorties<T> {
  const [avant, apres] = dansLOrdre(a, b);
  const comparable = comparabilite(avant, apres);
  const niveau = niveauDe(comparable);
  let ecart: ComparaisonSorties['ecart'] = null;
  if (niveau === 'comparables' && avant.rpe !== null && apres.rpe !== null) {
    const [allureAvant, allureApres] = [parKm(avant.dureeS, avant), parKm(apres.dureeS, apres)];
    const allurePct = arrondir(((allureApres - allureAvant) / allureAvant) * 100);
    const effort = apres.rpe - avant.rpe;
    ecart = {
      allureSKm: Math.round(allureApres) - Math.round(allureAvant),
      allurePct,
      effort,
      constat: constatDe(allurePct, effort),
    };
  }
  return { avant, apres, niveau, ...comparable, ecart };
}

/** Sorties du journal qu'aucune différence connue n'écarte de celle-ci, les plus récentes d'abord. */
export function sortiesProches<T extends SortieComparee>(cible: T, journal: readonly T[], limite = 10): T[] {
  return uneFois(journal)
    .filter((sortie) => comparabilite(cible, sortie).refus.length === 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limite);
}

export interface TestCompare {
  id: string;
  protocole: string;
  date: string;
  distanceM: number;
  dureeS: number;
  /** Ce que la personne a noté du terrain, du temps qu'il faisait et de ses sensations. */
  contexte: string;
  valideHumain: boolean;
}

export const REFUS_TESTS = ['meme-test', 'protocole', 'protocole-libre', 'format'] as const;
export type RefusTest = (typeof REFUS_TESTS)[number];

export interface ComparaisonTests {
  avant: TestCompare;
  apres: TestCompare;
  refus: RefusTest | null;
  /** Null si les deux tests ne se comparent pas. `sur` : le temps à distance égale, ou la distance à temps égal. */
  ecart: { sur: 'temps' | 'distance'; vitessePct: number; sens: 'mieux' | 'habituel' | 'moins-bien' } | null;
}

/** Deux tests se comparent s'ils ont le même protocole, et la même distance ou la même durée. */
export function comparerTests(a: TestCompare, b: TestCompare): ComparaisonTests {
  const [avant, apres] = dansLOrdre(a, b);
  const refuser = (refus: RefusTest): ComparaisonTests => ({ avant, apres, refus, ecart: null });
  if (a.id === b.id) return refuser('meme-test');
  if (a.protocole !== b.protocole) return refuser('protocole');
  // « Autre » ne dit pas ce qui a été fait : rien ne prouve que c'est deux fois la même chose.
  if (a.protocole === 'autre') return refuser('protocole-libre');
  const memeDistance = memeValeur(a.distanceM, b.distanceM);
  if (!memeDistance && !memeValeur(a.dureeS, b.dureeS)) return refuser('format');
  const [vitesseAvant, vitesseApres] = [avant.distanceM / avant.dureeS, apres.distanceM / apres.dureeS];
  const vitessePct = arrondir(((vitesseApres - vitesseAvant) / vitesseAvant) * 100);
  const direction = sens(vitessePct, VARIATION_HABITUELLE.allurePct);
  return {
    avant,
    apres,
    refus: null,
    ecart: {
      sur: memeDistance ? 'temps' : 'distance',
      vitessePct,
      sens: direction > 0 ? 'mieux' : direction < 0 ? 'moins-bien' : 'habituel',
    },
  };
}

/** Température et vent d'une sortie, tels que la personne les note. Un champ vide n'est pas zéro degré. */
export function validerConditions(saisie: { temperature: string; vent: string }, langue: Locale): Resultat<Conditions> {
  const texte = saisie.temperature.trim().replace('−', '-');
  const temperatureC = texte === '' ? null : /^-?\d{1,2}$/.test(texte) ? Number(texte) : Number.NaN;
  if (temperatureC !== null && !(temperatureC >= TEMPERATURE_MIN && temperatureC <= TEMPERATURE_MAX)) {
    return echec([{ champ: 'temperature', message: getT(langue)('lab.invalidTemperature') }]);
  }
  // « -0 » se garde comme 0.
  return reussi({
    temperatureC: temperatureC === null ? null : temperatureC + 0,
    vent: VENTS.find((v) => v === saisie.vent) ?? null,
  });
}

/** Note d'une comparaison gardée. Elle ne sert qu'à la personne qui l'écrit. */
export function validerNoteComparaison(saisie: string, langue: Locale): Resultat<string> {
  const note = nettoyerTexte(saisie, true);
  if (note.length <= NOTE_COMPARAISON_MAX) return reussi(note);
  return echec([{ champ: 'note', message: getT(langue)('lab.reportTooLong', { max: NOTE_COMPARAISON_MAX }) }]);
}
