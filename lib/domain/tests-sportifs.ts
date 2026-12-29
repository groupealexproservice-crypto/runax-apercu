/**
 * Tests du Performance Lab (docs/performance-lab.md) : lecture d'une saisie, valeurs qu'un test permet d'estimer, et ce
 * qui permet ou non de comparer deux tests. Fonctions pures ; les protocoles sont dans ./protocoles.ts.
 *
 * Une valeur tirée d'un protocole du site est toujours une estimation, avec la marge publiée. Seul un test de
 * laboratoire donne des valeurs mesurées, et le site n'invente pas leur marge.
 */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import {
  LIMITES,
  TEMPERATURE_MAX,
  TEMPERATURE_MIN,
  VARIATION_HABITUELLE,
  VENTS,
  type NiveauComparaison,
  type Vent,
} from './comparateur';
import { formaterEntier } from './formats';
import {
  DATE_PLANCHER,
  DESCRIPTIONS_INDICATEURS,
  formaterMesure,
  lireValeur,
  nombreSeul,
  NOTE_MESURE_MAX,
  REALISE_PAR_MAX,
  type Indicateur,
  type NatureMesure,
} from './mesures';
import { PROTOCOLES, type ChampTest, type CodeProtocole, type GenreChamp } from './protocoles';
import { formaterAllure, parseTemps } from './temps';
import {
  ajouterJoursIso,
  echec,
  estDateIso,
  nettoyerTexte,
  reussi,
  type ErreurChamp,
  type Resultat,
} from './validation';

/** Un test se fait à plat : ni sentier, ni parcours mixte. */
export const SURFACES_TEST = ['piste', 'route', 'tapis'] as const;
export type SurfaceTest = (typeof SURFACES_TEST)[number];

/** Valeurs qu'un laboratoire peut donner, dans l'ordre du formulaire. */
export const INDICATEURS_LABORATOIRE = [
  'fc-max',
  'fc-seuil-1',
  'fc-seuil-2',
  'allure-seuil-1',
  'allure-seuil-2',
  'vma',
  'vo2max',
  'economie',
] as const satisfies readonly Indicateur[];

export const MATERIEL_MAX = 120;
export const JOURS_PREVUS_MAX = 180;

export interface ConditionsTest {
  surface: SurfaceTest;
  temperatureC: number | null;
  vent: Vent | null;
  materiel: string;
}

/** Contenu gardé, chiffré, avec le test. */
export interface ContenuTest {
  v: 1;
  conditions: ConditionsTest;
  /** Par champ du protocole ; par indicateur pour un test de laboratoire. */
  resultats: Record<string, number>;
  encadrePar: string;
  note: string;
}

export interface TestFait {
  id: string;
  protocole: CodeProtocole;
  version: number;
  jour: string;
  contenu: ContenuTest;
}

export interface SaisieTest {
  jour: string;
  surface: string;
  temperatureC: string;
  vent: string;
  materiel: string;
  encadrePar: string;
  note: string;
  champs: Readonly<Record<string, string>>;
}

/** « 6 400 » et « 6400 » : la même distance. Une virgule n'a pas de sens ici. */
function lireEntier(brut: string): number | null {
  const texte = brut.replace(/\s/g, '');
  return /^\d+$/.test(texte) ? Number(texte) : null;
}

function lireChamp(genre: GenreChamp, brut: string): number | null {
  if (genre === 'allure') return brut.includes(':') ? parseTemps(brut) : null;
  return lireEntier(brut);
}

export function formaterChamp(genre: GenreChamp, valeur: number, langue: Locale): string {
  if (genre === 'allure') return formaterAllure(valeur);
  if (genre === 'battements') return `${valeur} bpm`;
  if (genre === 'metres') return `${formaterEntier(valeur, langue)} m`;
  return langue === 'en' ? `${valeur} out of 10` : `${valeur} sur 10`;
}

function lireResultats(
  protocole: CodeProtocole,
  bruts: SaisieTest['champs'],
  langue: Locale,
): { resultats: Record<string, number>; erreurs: ErreurChamp[] } {
  const t = getT(langue);
  const resultats: Record<string, number> = {};
  const erreurs: ErreurChamp[] = [];
  const refuser = (champ: string, min: string, max: string) =>
    erreurs.push({ champ, message: t('lab.errors.value', { min, max }) });

  if (protocole === 'laboratoire') {
    for (const indicateur of INDICATEURS_LABORATOIRE) {
      const brut = (bruts[indicateur] ?? '').trim();
      if (brut === '') continue;
      const { min, max } = DESCRIPTIONS_INDICATEURS[indicateur];
      const valeur = lireValeur(indicateur, brut);
      if (valeur === null || valeur < min || valeur > max) {
        refuser(indicateur, nombreSeul(indicateur, min, langue), formaterMesure(indicateur, max, langue));
      } else resultats[indicateur] = valeur;
    }
    if (erreurs.length === 0 && Object.keys(resultats).length === 0) {
      erreurs.push({ champ: 'resultats', message: t('lab.errors.oneResult') });
    }
    return { resultats, erreurs };
  }

  for (const { id, genre, requis, min, max } of PROTOCOLES[protocole].champs) {
    const brut = (bruts[id] ?? '').trim();
    if (brut === '' && !requis) continue;
    const valeur = lireChamp(genre, brut);
    if (valeur === null || valeur < min || valeur > max) {
      refuser(id, formaterChamp(genre, min, langue), formaterChamp(genre, max, langue));
    } else resultats[id] = valeur;
  }
  const { aise, hesitante } = resultats;
  if (aise !== undefined && hesitante !== undefined && hesitante >= aise) {
    erreurs.push({ champ: 'hesitante', message: t('lab.errors.harderIsFaster') });
  }
  return { resultats, erreurs };
}

export function validerTest(
  protocole: CodeProtocole,
  saisie: SaisieTest,
  aujourdhui: string,
  langue: Locale,
): Resultat<{ jour: string; contenu: ContenuTest }> {
  const t = getT(langue);
  const { resultats, erreurs } = lireResultats(protocole, saisie.champs, langue);

  const jour = saisie.jour.trim();
  if (!estDateIso(jour) || jour < DATE_PLANCHER || jour > aujourdhui) {
    erreurs.push({ champ: 'jour', message: t('lab.errors.date') });
  }
  const surface = SURFACES_TEST.find((possible) => possible === saisie.surface);
  if (surface === undefined) erreurs.push({ champ: 'surface', message: t('lab.errors.surface') });

  // Sur un tapis, ni la température dehors ni le vent ne comptent.
  const dehors = surface !== 'tapis';
  const brut = dehors ? saisie.temperatureC.trim() : '';
  const temperatureC = brut === '' ? null : Number(brut.replace('−', '-'));
  if (
    temperatureC !== null &&
    (!Number.isInteger(temperatureC) || temperatureC < TEMPERATURE_MIN || temperatureC > TEMPERATURE_MAX)
  ) {
    const message = t('lab.errors.temperature', { min: TEMPERATURE_MIN, max: TEMPERATURE_MAX });
    erreurs.push({ champ: 'temperatureC', message });
  }
  const vent = dehors ? (VENTS.find((possible) => possible === saisie.vent) ?? null) : null;

  const materiel = nettoyerTexte(saisie.materiel);
  const encadrePar = nettoyerTexte(saisie.encadrePar);
  const note = nettoyerTexte(saisie.note, true);
  if (protocole === 'laboratoire' && encadrePar === '') {
    erreurs.push({ champ: 'encadrePar', message: t('lab.errors.by') });
  }
  for (const [champ, texte, limite] of [
    ['materiel', materiel, MATERIEL_MAX],
    ['encadrePar', encadrePar, REALISE_PAR_MAX],
    ['note', note, NOTE_MESURE_MAX],
  ] as const) {
    if ([...texte].length > limite) erreurs.push({ champ, message: t('lab.errors.tooLong', { max: limite }) });
  }

  if (erreurs.length > 0 || surface === undefined) return echec(erreurs);
  return reussi({
    jour,
    contenu: { v: 1, conditions: { surface, temperatureC, vent, materiel }, resultats, encadrePar, note },
  });
}

export function validerJourPrevu(brut: string, aujourdhui: string, langue: Locale): Resultat<string> {
  const jour = brut.trim();
  if (estDateIso(jour) && jour >= aujourdhui && jour <= ajouterJoursIso(aujourdhui, JOURS_PREVUS_MAX)) {
    return reussi(jour);
  }
  return echec([{ champ: 'jour', message: getT(langue)('lab.errors.plannedDate', { max: JOURS_PREVUS_MAX }) }]);
}

/** Relit le contenu d'un test. Une version inconnue ne se devine pas : elle est refusée. */
export function lireContenuTest(texte: string): ContenuTest {
  const contenu = JSON.parse(texte) as Partial<ContenuTest> | null;
  if (contenu?.v !== 1) throw new Error('Test illisible : version inconnue.');
  return contenu as ContenuTest;
}

export interface ValeurTiree {
  indicateur: Indicateur;
  valeur: number;
  nature: NatureMesure;
  /** Marge publiée du protocole, de la plus basse à la plus haute ; null pour un laboratoire. */
  fourchette: [number, number] | null;
}

/** Erreurs types publiées (McGehee et al., 2005) et variation d'un essai à l'autre (Dabonneville et al., 2003). */
const ERREUR_SEUIL_MS = 0.21;
const ERREUR_SEUIL_BATTEMENTS = 8;
const VARIATION_CINQ_MINUTES = 0.02;

const dixieme = (valeur: number) => Math.round(valeur * 10) / 10;

/** Ce qu'un test dit d'un indicateur, avec sa marge. Un palier à allure fixe ne mesure que lui-même. */
export function valeursTirees(protocole: CodeProtocole, resultats: ContenuTest['resultats']): ValeurTiree[] {
  const { distance, fc, aise, hesitante } = resultats;
  if (protocole === 'laboratoire') {
    return INDICATEURS_LABORATOIRE.flatMap((indicateur) => {
      const valeur = resultats[indicateur];
      return valeur === undefined ? [] : [{ indicateur, valeur, nature: 'mesuree' as const, fourchette: null }];
    });
  }
  if (protocole === 'parole' && aise !== undefined && hesitante !== undefined) {
    return [{ indicateur: 'allure-seuil-1', valeur: hesitante, nature: 'estimee', fourchette: [hesitante, aise] }];
  }
  if (protocole === 'cinq-minutes' && distance !== undefined) {
    const kmh = (distance * 12) / 1000;
    const fourchette: [number, number] = [
      dixieme(kmh * (1 - VARIATION_CINQ_MINUTES)),
      dixieme(kmh * (1 + VARIATION_CINQ_MINUTES)),
    ];
    return [{ indicateur: 'vma', valeur: dixieme(kmh), nature: 'estimee', fourchette }];
  }
  if (protocole === 'trente-minutes' && distance !== undefined) {
    const metresParSeconde = distance / 1800;
    const allure = (vitesse: number) => Math.round(1000 / vitesse);
    const valeurs: ValeurTiree[] = [
      {
        indicateur: 'allure-seuil-2',
        valeur: allure(metresParSeconde),
        nature: 'estimee',
        fourchette: [allure(metresParSeconde + ERREUR_SEUIL_MS), allure(metresParSeconde - ERREUR_SEUIL_MS)],
      },
    ];
    if (fc !== undefined) {
      valeurs.push({
        indicateur: 'fc-seuil-2',
        valeur: fc,
        nature: 'estimee',
        fourchette: [fc - ERREUR_SEUIL_BATTEMENTS, fc + ERREUR_SEUIL_BATTEMENTS],
      });
    }
    return valeurs;
  }
  return [];
}

export const REFUS_TEST = ['protocole', 'surface', 'allure', 'temperature', 'vent'] as const;
export type RefusTest = (typeof REFUS_TEST)[number];
export const RESERVES_TEST = ['version', 'temperature-inconnue', 'materiel', 'laboratoire'] as const;
export type ReserveTest = (typeof RESERVES_TEST)[number];

export type SensEcart = 'mieux' | 'stable' | 'moins-bien';

export interface EcartTest {
  /** Champ du protocole, ou indicateur tiré du test. */
  champ: string;
  avant: number;
  apres: number;
  ecart: number;
  /** Null quand rien ne permet de conclure : tests non comparables, ou laboratoire sans marge connue. */
  sens: SensEcart | null;
}

export interface ComparaisonTests {
  niveau: NiveauComparaison;
  refus: RefusTest[];
  reserves: ReserveTest[];
  ecarts: EcartTest[];
}

/** Un écart parle à partir de la variation habituelle. `baisse` : une valeur plus basse est meilleure. */
const sensDe = (ecart: number, seuil: number, baisse: boolean): SensEcart =>
  Math.abs(ecart) < seuil ? 'stable' : ecart < 0 === baisse ? 'mieux' : 'moins-bien';

function ecartsDe(avant: TestFait, apres: TestFait): EcartTest[] {
  const [a, b] = [avant.contenu.resultats, apres.contenu.resultats];
  const ecartDe = (champ: string, x: number, y: number, sens: (ecart: number) => SensEcart | null): EcartTest => {
    const ecart = Math.round((y - x) * 100) / 100;
    return { champ, avant: x, apres: y, ecart, sens: sens(ecart) };
  };
  if (avant.protocole === 'palier-fixe') {
    return [
      ecartDe('fc', a.fc ?? 0, b.fc ?? 0, (e) => sensDe(e, VARIATION_HABITUELLE.battements, true)),
      ecartDe('effort', a.effort ?? 0, b.effort ?? 0, (e) => sensDe(e, VARIATION_HABITUELLE.effort, true)),
    ];
  }
  const tirees = valeursTirees(apres.protocole, b);
  return valeursTirees(avant.protocole, a).flatMap(({ indicateur, valeur, fourchette }) => {
    const suivante = tirees.find((autre) => autre.indicateur === indicateur);
    if (suivante === undefined) return [];
    const largeur = Math.max(...[fourchette, suivante.fourchette].map((f) => (f === null ? 0 : f[1] - f[0])));
    const sens = (ecart: number): SensEcart | null => {
      if (avant.protocole === 'laboratoire') return null;
      if (avant.protocole === 'parole') return sensDe(ecart, largeur + 1, true);
      if (indicateur === 'fc-seuil-2') return null;
      return sensDe(ecart, valeur * VARIATION_HABITUELLE.allure, indicateur !== 'vma');
    };
    return [ecartDe(indicateur, valeur, suivante.valeur, sens)];
  });
}

const plier = (texte: string) => texte.trim().toLowerCase();

/** Deux tests de la même personne, le plus ancien d'abord. */
export function comparerTests(avant: TestFait, apres: TestFait): ComparaisonTests {
  if (avant.protocole !== apres.protocole) {
    return { niveau: 'non-comparables', refus: ['protocole'], reserves: [], ecarts: [] };
  }
  const refus: RefusTest[] = [];
  const reserves: ReserveTest[] = [];
  const [a, b] = [avant.contenu, apres.contenu];
  if (a.conditions.surface !== b.conditions.surface) refus.push('surface');
  const [allureA, allureB] = [a.resultats.allure, b.resultats.allure];
  if (
    allureA !== undefined &&
    allureB !== undefined &&
    Math.abs(allureB - allureA) > allureA * VARIATION_HABITUELLE.allure
  ) {
    refus.push('allure');
  }
  if (a.conditions.surface !== 'tapis' && b.conditions.surface !== 'tapis') {
    const [avantC, apresC] = [a.conditions.temperatureC, b.conditions.temperatureC];
    if (avantC === null || apresC === null) reserves.push('temperature-inconnue');
    else if (Math.abs(avantC - apresC) > LIMITES.temperatureC) refus.push('temperature');
    if ((a.conditions.vent === 'fort') !== (b.conditions.vent === 'fort')) refus.push('vent');
  }
  if (avant.version !== apres.version) reserves.push('version');
  if (plier(a.conditions.materiel) !== plier(b.conditions.materiel)) reserves.push('materiel');
  if (plier(a.encadrePar) !== plier(b.encadrePar) && avant.protocole === 'laboratoire') reserves.push('laboratoire');

  const niveau: NiveauComparaison =
    refus.length > 0 ? 'non-comparables' : reserves.length > 0 ? 'avec-reserve' : 'comparables';
  const ecarts = ecartsDe(avant, apres);
  return { niveau, refus, reserves, ecarts: refus.length > 0 ? ecarts.map((e) => ({ ...e, sens: null })) : ecarts };
}

/** Champs d'un formulaire de test : ceux du protocole, ou les valeurs d'un laboratoire. */
export function champsDe(protocole: CodeProtocole): readonly ChampTest[] {
  if (protocole !== 'laboratoire') return PROTOCOLES[protocole].champs;
  return INDICATEURS_LABORATOIRE.map((id) => {
    const { unite, min, max } = DESCRIPTIONS_INDICATEURS[id];
    const genre = unite === 'allure' ? 'allure' : 'battements';
    return { id, genre, requis: false, min, max };
  });
}
