/**
 * Mesures du Performance Lab (docs/performance-lab.md). Fonctions pures.
 *
 * Trois natures, jamais mélangées : mesurée (instrument, laboratoire), déclarée (la personne la donne), estimée (une
 * formule, sur le site ou dans une montre). La nature se tire de l'indicateur et de sa source : personne ne la choisit.
 * Les bornes refusent une faute de frappe. Elles ne disent rien de la santé de la personne.
 */
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import type { OrigineSortie } from './sorties';
import { formaterAllure, parseTemps } from './temps';
import { echec, estDateIso, nettoyerTexte, reussi, type ErreurChamp, type Resultat } from './validation';

export const NATURES_MESURE = ['mesuree', 'declaree', 'estimee'] as const;
export type NatureMesure = (typeof NATURES_MESURE)[number];

/** « test » : un test du Lab. « calcul » : un calcul fait à l'écran. « journal » : tirée des sorties par le site. */
export const SOURCES_MESURE = ['laboratoire', 'test', 'capteur', 'montre', 'saisie', 'calcul', 'journal'] as const;
export type SourceMesure = (typeof SOURCES_MESURE)[number];

export const INDICATEURS = [
  'fc-max',
  'fc-repos',
  'fc-seuil-1',
  'fc-seuil-2',
  'allure-seuil-1',
  'allure-seuil-2',
  'vma',
  'vo2max',
  'economie',
  'sudation',
  'sodium-sueur',
] as const;
export type Indicateur = (typeof INDICATEURS)[number];

export type UniteMesure = 'battements' | 'allure' | 'vitesse' | 'vo2' | 'economie' | 'sudation' | 'sodium';

interface DescriptionIndicateur {
  unite: UniteMesure;
  min: number;
  max: number;
  decimales: 0 | 1 | 2;
  /** Sources proposées à la saisie. */
  sources: readonly SourceMesure[];
}

const SAISIE_COEUR = ['capteur', 'laboratoire', 'saisie'] as const;
const SAISIE_SEUIL = ['laboratoire', 'montre', 'saisie'] as const;

export const DESCRIPTIONS_INDICATEURS: Readonly<Record<Indicateur, DescriptionIndicateur>> = {
  'fc-max': { unite: 'battements', min: 100, max: 230, decimales: 0, sources: SAISIE_COEUR },
  'fc-repos': { unite: 'battements', min: 25, max: 120, decimales: 0, sources: SAISIE_COEUR },
  'fc-seuil-1': { unite: 'battements', min: 80, max: 210, decimales: 0, sources: SAISIE_SEUIL },
  'fc-seuil-2': { unite: 'battements', min: 90, max: 220, decimales: 0, sources: SAISIE_SEUIL },
  'allure-seuil-1': { unite: 'allure', min: 130, max: 900, decimales: 0, sources: SAISIE_SEUIL },
  'allure-seuil-2': { unite: 'allure', min: 130, max: 900, decimales: 0, sources: SAISIE_SEUIL },
  vma: { unite: 'vitesse', min: 6, max: 28, decimales: 1, sources: SAISIE_SEUIL },
  vo2max: { unite: 'vo2', min: 15, max: 95, decimales: 1, sources: SAISIE_SEUIL },
  economie: { unite: 'economie', min: 120, max: 320, decimales: 0, sources: ['laboratoire'] },
  sudation: { unite: 'sudation', min: 0.1, max: 4, decimales: 2, sources: ['laboratoire', 'saisie'] },
  'sodium-sueur': { unite: 'sodium', min: 100, max: 3000, decimales: 0, sources: ['laboratoire'] },
};

export const METHODE_MAX = 120;
export const REALISE_PAR_MAX = 120;
export const NOTE_MESURE_MAX = 300;
export const DATE_PLANCHER = '2000-01-01';

/** Au-delà, une valeur est encore montrée, avec le conseil de la refaire. Choix du site, pas une norme. */
export const MOIS_AVANT_CONFIRMATION = 6;

export function estIndicateur(valeur: string): valeur is Indicateur {
  return (INDICATEURS as readonly string[]).includes(valeur);
}

export function sourcesDe(indicateur: Indicateur): readonly SourceMesure[] {
  return DESCRIPTIONS_INDICATEURS[indicateur].sources;
}

/** Nature d'une valeur. Un test du Lab dit lui-même la nature de chacun de ses résultats (lib/domain/tests-sportifs.ts). */
export function natureDeMesure(indicateur: Indicateur, source: Exclude<SourceMesure, 'test'>): NatureMesure {
  if (source === 'saisie') return 'declaree';
  if (source === 'laboratoire') return 'mesuree';
  // Un capteur lit le cœur ; il ne lit ni un seuil, ni une VO₂ max.
  if (source === 'capteur') return DESCRIPTIONS_INDICATEURS[indicateur].unite === 'battements' ? 'mesuree' : 'estimee';
  return 'estimee';
}

/** Chiffres d'une sortie : lus par un appareil, ou écrits (ou réécrits) à la main. */
export function natureDeSortie({
  origine,
  chiffresCorriges,
}: {
  origine: OrigineSortie;
  chiffresCorriges: boolean;
}): NatureMesure {
  return origine === 'saisie' || chiffresCorriges ? 'declaree' : 'mesuree';
}

export interface Mesure {
  id: string;
  indicateur: Indicateur;
  nature: NatureMesure;
  source: SourceMesure;
  valeur: number;
  methode: string;
  /** Laboratoire ou personne qui a fait la mesure, tel que la personne l'écrit. */
  realisePar: string;
  note: string;
  mesureLe: string;
  /** Mesure que celle-ci corrige. */
  remplaceId: string | null;
  retireeLe: string | null;
  motifRetrait: 'corrigee' | 'erreur' | null;
  creeLe: string;
}

export interface SaisieMesure {
  indicateur: string;
  source: string;
  valeur: string;
  date: string;
  methode: string;
  realisePar: string;
  note: string;
}

export type MesureValidee = Pick<
  Mesure,
  'indicateur' | 'nature' | 'source' | 'valeur' | 'methode' | 'realisePar' | 'note' | 'mesureLe'
>;

/** Valeur saisie, dans l'unité de l'indicateur ; null si elle ne se lit pas. Une allure demande ses deux-points. */
export function lireValeur(indicateur: Indicateur, brut: string): number | null {
  const { unite, decimales } = DESCRIPTIONS_INDICATEURS[indicateur];
  if (unite === 'allure') return brut.includes(':') ? parseTemps(brut) : null;
  const texte = brut.trim().replace(',', '.');
  if (!new RegExp(decimales === 0 ? '^\\d+$' : `^\\d+(\\.\\d{1,${decimales}})?$`).test(texte)) return null;
  return Number(texte);
}

export function validerMesure(saisie: SaisieMesure, aujourdhui: string, langue: Locale): Resultat<MesureValidee> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const indicateur = saisie.indicateur.trim();
  if (!estIndicateur(indicateur)) return echec([{ champ: 'indicateur', message: t('lab.errors.indicator') }]);

  const source = saisie.source.trim() as SourceMesure;
  if (!sourcesDe(indicateur).includes(source)) erreurs.push({ champ: 'source', message: t('lab.errors.source') });

  const { min, max } = DESCRIPTIONS_INDICATEURS[indicateur];
  const valeur = lireValeur(indicateur, saisie.valeur);
  if (valeur === null || valeur < min || valeur > max) {
    const message = t('lab.errors.value', {
      min: nombreSeul(indicateur, min, langue),
      max: formaterMesure(indicateur, max, langue),
    });
    erreurs.push({ champ: 'valeur', message });
  }

  const date = saisie.date.trim();
  if (!estDateIso(date) || date < DATE_PLANCHER || date > aujourdhui) {
    erreurs.push({ champ: 'date', message: t('lab.errors.date') });
  }

  const realisePar = nettoyerTexte(saisie.realisePar);
  if (source === 'laboratoire' && realisePar === '') {
    erreurs.push({ champ: 'realisePar', message: t('lab.errors.by') });
  }
  const methode = nettoyerTexte(saisie.methode);
  const note = nettoyerTexte(saisie.note, true);
  for (const [champ, texte, limite] of [
    ['methode', methode, METHODE_MAX],
    ['realisePar', realisePar, REALISE_PAR_MAX],
    ['note', note, NOTE_MESURE_MAX],
  ] as const) {
    if ([...texte].length > limite) erreurs.push({ champ, message: t('lab.errors.tooLong', { max: limite }) });
  }

  if (erreurs.length > 0 || valeur === null) return echec(erreurs);
  const nature = natureDeMesure(indicateur, source as Exclude<SourceMesure, 'test'>);
  return reussi({ indicateur, nature, source, valeur, methode, realisePar, note, mesureLe: date });
}

/** Mesures en vigueur : ni retirées, ni corrigées. */
export function enVigueur<T extends Pick<Mesure, 'retireeLe'>>(mesures: readonly T[]): T[] {
  return mesures.filter((mesure) => mesure.retireeLe === null);
}

function plusRecente(a: Mesure, b: Mesure): number {
  return b.mesureLe.localeCompare(a.mesureLe) || b.creeLe.localeCompare(a.creeLe);
}

export interface EtatIndicateur {
  indicateur: Indicateur;
  mesuree: Mesure | null;
  declaree: Mesure | null;
  estimee: Mesure | null;
}

/** Dernière valeur de chaque nature, par indicateur : une estimation récente ne cache jamais une mesure. */
export function etatDesMesures(mesures: readonly Mesure[]): EtatIndicateur[] {
  const rangees = enVigueur(mesures).sort(plusRecente);
  return INDICATEURS.flatMap((indicateur) => {
    const derniere = (nature: NatureMesure) =>
      rangees.find((mesure) => mesure.indicateur === indicateur && mesure.nature === nature) ?? null;
    const etat = {
      indicateur,
      mesuree: derniere('mesuree'),
      declaree: derniere('declaree'),
      estimee: derniere('estimee'),
    };
    return etat.mesuree || etat.declaree || etat.estimee ? [etat] : [];
  });
}

/** Valeur la mieux appuyée d'un indicateur : mesurée, sinon déclarée, sinon estimée. */
export function valeurRetenue(etat: EtatIndicateur): Mesure {
  return (etat.mesuree ?? etat.declaree ?? etat.estimee) as Mesure;
}

export const CODES_ECART = ['seuil-au-dessus-du-max', 'repos-au-dessus-du-seuil', 'seuils-inverses'] as const;
export type CodeEcart = (typeof CODES_ECART)[number];

/** Valeurs qui se contredisent. Le site les montre toutes : il ne sait pas laquelle est fausse. */
export function ecartsAVerifier(mesures: readonly Mesure[]): { code: CodeEcart; ids: string[] }[] {
  const etats = new Map(etatDesMesures(mesures).map((etat) => [etat.indicateur, valeurRetenue(etat)]));
  const ecarts: { code: CodeEcart; ids: string[] }[] = [];
  const verifier = (code: CodeEcart, a: Indicateur, b: Indicateur, faux: (a: number, b: number) => boolean) => {
    const [premiere, seconde] = [etats.get(a), etats.get(b)];
    if (premiere && seconde && faux(premiere.valeur, seconde.valeur) && !ecarts.some((ecart) => ecart.code === code)) {
      ecarts.push({ code, ids: [premiere.id, seconde.id] });
    }
  };
  verifier('seuil-au-dessus-du-max', 'fc-max', 'fc-seuil-2', (max, seuil) => seuil >= max);
  verifier('repos-au-dessus-du-seuil', 'fc-repos', 'fc-seuil-1', (repos, seuil) => repos >= seuil);
  verifier('seuils-inverses', 'fc-seuil-1', 'fc-seuil-2', (premier, second) => premier >= second);
  // Une allure plus basse est plus rapide : au second seuil, elle descend.
  verifier('seuils-inverses', 'allure-seuil-1', 'allure-seuil-2', (premier, second) => premier <= second);
  return ecarts;
}

/** Mois entiers écoulés entre deux jours. */
export function moisDepuis(jour: string, aujourdhui: string): number {
  const [a, m, j] = jour.split('-').map(Number) as [number, number, number];
  const [a2, m2, j2] = aujourdhui.split('-').map(Number) as [number, number, number];
  return Math.max(0, (a2 - a) * 12 + (m2 - m) - (j2 < j ? 1 : 0));
}

export type RaisonMesures = 'indicateur' | 'nature' | 'source' | 'methode';

/** Deux mesures ne se comparent que faites de la même façon : sinon l'écart peut venir de la méthode. */
export function comparerMesures(
  avant: Mesure,
  apres: Mesure,
): { comparable: boolean; ecart: number | null; raisons: RaisonMesures[] } {
  const plier = (texte: string) => texte.trim().toLowerCase();
  let raison: RaisonMesures | null = null;
  if (avant.indicateur !== apres.indicateur) raison = 'indicateur';
  else if (avant.nature !== apres.nature) raison = 'nature';
  else if (avant.source !== apres.source) raison = 'source';
  else if (plier(avant.methode) !== plier(apres.methode)) raison = 'methode';
  if (raison !== null) return { comparable: false, ecart: null, raisons: [raison] };
  return { comparable: true, ecart: Math.round((apres.valeur - avant.valeur) * 100) / 100, raisons: [] };
}

/** La dernière mesure faite de la même façon, parmi les précédentes, la plus récente d'abord ; null s'il n'y en a pas. */
export function precedenteComparable<T extends Mesure>(mesure: Mesure, precedentes: readonly T[]): T | null {
  return precedentes.find((avant) => comparerMesures(avant, mesure).comparable) ?? null;
}

const UNITES: Readonly<Record<Locale, Readonly<Record<UniteMesure, string>>>> = {
  fr: {
    battements: 'bpm',
    allure: '/km',
    vitesse: 'km/h',
    vo2: 'ml/kg/min',
    economie: 'ml/kg/km',
    sudation: 'L/h',
    sodium: 'mg/L',
  },
  en: {
    battements: 'bpm',
    allure: '/km',
    vitesse: 'km/h',
    vo2: 'ml/kg/min',
    economie: 'ml/kg/km',
    sudation: 'L/h',
    sodium: 'mg/L',
  },
};

export function uniteDe(indicateur: Indicateur, langue: Locale): string {
  return UNITES[langue][DESCRIPTIONS_INDICATEURS[indicateur].unite];
}

/** Le nombre sans son unité ; une allure garde sa forme « 4:35 ». */
export function nombreSeul(indicateur: Indicateur, valeur: number, langue: Locale): string {
  const { unite, decimales } = DESCRIPTIONS_INDICATEURS[indicateur];
  if (unite === 'allure') return formaterAllure(valeur).replace(' /km', '');
  return new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: decimales }).format(valeur);
}

/** « 188 bpm », « 4:35 /km » : nombre et unité ne se séparent pas en fin de ligne. */
export function formaterMesure(indicateur: Indicateur, valeur: number, langue: Locale): string {
  const espace = langue === 'fr' ? '\u00a0' : ' ';
  return `${nombreSeul(indicateur, valeur, langue)}${espace}${uniteDe(indicateur, langue)}`;
}
