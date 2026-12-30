/**
 * Une période d'entraînement, et deux périodes côte à côte (laboratoire). Fonctions pures : des sommes tirées du journal,
 * sans note ni verdict. Une semaine va du lundi au dimanche ; deux périodes comparées ont la même longueur et ne se
 * chevauchent pas. Les bandes d'effort sont celles du suivi (lib/domain/fenetres.ts).
 */
import { chargeComparable, chargeCumulee } from '@/lib/domain/charge';
import { courses, metresCourus, uneFois, type SortieCourable } from '@/lib/domain/comptage';
import { lundiDe } from '@/lib/domain/performance';
import type { OrigineSortie } from '@/lib/domain/sorties';
import { ajouterJoursIso, echec, estDateIso, reussi, type ErreurChamp, type Resultat } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { sourceDe } from './assemblage';
import { SEMAINES_PERIODE_MAX } from './rapports-bornes';

export interface SeanceDeBloc extends SortieCourable {
  date: string;
  dureeS: number;
  rpe: number | null;
  origine: OrigineSortie;
}

export interface ChoixPeriodes {
  /** Deux lundis, le plus ancien d'abord. */
  debutA: string;
  debutB: string;
  semaines: number;
}

export const BANDES_EFFORT = ['facile', 'soutenu', 'dur', 'inconnu'] as const;
export type BandeEffort = (typeof BANDES_EFFORT)[number];

export interface Bloc {
  debut: string;
  fin: string;
  courses: number;
  distanceM: number;
  dureeCourseS: number;
  plusLongueM: number;
  /** Toutes les activités, chacune une fois. */
  seances: number;
  /** Séances saisies à la main. Les autres viennent d'un fichier, d'un enregistrement ou d'un appareil. */
  declarees: number;
  dureeS: number;
  /** Effort noté × minutes, estimé ; null si une séance n'a pas d'effort noté, ou s'il n'y a aucune séance. */
  charge: number | null;
  sansEffort: number;
  /** Jours finis de la période sans aucune séance : un jour à venir n'en est pas un. */
  joursSansSeance: number;
  minutes: Record<BandeEffort, number>;
}

/** « avant-suivi » n'existe que pour un coach, qui ne lit pas toujours le journal d'avant son suivi. */
export const RESERVES_BLOCS = ['periode-en-cours', 'periode-vide', 'avant-suivi', 'effort-incomplet'] as const;
export type ReserveBlocs = (typeof RESERVES_BLOCS)[number];

export interface ComparaisonBlocs {
  avant: Bloc;
  apres: Bloc;
  reserves: ReserveBlocs[];
}

/** D'où viennent les distances et les durées d'une période : une seule source, ou les deux mêlées. */
export function natureDesSommes({ seances, declarees }: Bloc): 'mesuree' | 'declaree' | 'mixte' {
  return declarees === 0 ? 'mesuree' : declarees === seances ? 'declaree' : 'mixte';
}

/** Une période pas finie, sans séance ou lue en partie se lit, mais ne se compare pas. */
export function periodesComparables(reserves: readonly ReserveBlocs[]): boolean {
  return reserves.every((reserve) => reserve === 'effort-incomplet');
}

/** Les dernières semaines finies, et autant de semaines juste avant. */
export function periodesParDefaut(aujourdhui: string, semaines = 4): ChoixPeriodes {
  const lundi = lundiDe(aujourdhui) ?? aujourdhui;
  return {
    debutA: ajouterJoursIso(lundi, -14 * semaines),
    debutB: ajouterJoursIso(lundi, -7 * semaines),
    semaines,
  };
}

/** Lundi de la semaine choisie ; null pour une date illisible ou à venir. */
export function debutDePeriode(brut: string, aujourdhui: string): string | null {
  const date = brut.trim();
  return estDateIso(date) && date <= aujourdhui ? lundiDe(date) : null;
}

export function semainesDePeriode(brut: string): number | null {
  const semaines = /^\d{1,2}$/.test(brut.trim()) ? Number(brut) : 0;
  return semaines >= 1 && semaines <= SEMAINES_PERIODE_MAX ? semaines : null;
}

export function finDePeriode(debut: string, semaines: number): string {
  return ajouterJoursIso(debut, 7 * semaines - 1);
}

export interface SaisiePeriodes {
  debutA: string;
  debutB: string;
  semaines: string;
}

/** Ce que montre le formulaire, et le choix qu'il vaut. Un champ vide reprend les périodes proposées. */
export function choixDesPeriodes(
  saisie: SaisiePeriodes,
  aujourdhui: string,
  langue: Locale,
): { saisie: SaisiePeriodes; choix: Resultat<ChoixPeriodes> } {
  const parDefaut = periodesParDefaut(aujourdhui);
  const montree = {
    debutA: saisie.debutA || parDefaut.debutA,
    debutB: saisie.debutB || parDefaut.debutB,
    semaines: saisie.semaines || String(parDefaut.semaines),
  };
  return { saisie: montree, choix: validerPeriodes(montree, aujourdhui, langue) };
}

export function validerPeriodes(saisie: SaisiePeriodes, aujourdhui: string, langue: Locale): Resultat<ChoixPeriodes> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const debuts = (['debutA', 'debutB'] as const).map((champ) => {
    const debut = debutDePeriode(saisie[champ], aujourdhui);
    if (debut === null) erreurs.push({ champ, message: t('lab.periodDate') });
    return debut ?? '';
  });
  const semaines = semainesDePeriode(saisie.semaines);
  if (semaines === null) {
    erreurs.push({ champ: 'semaines', message: t('lab.periodWeeks', { max: SEMAINES_PERIODE_MAX }) });
  }
  const [debutA = '', debutB = ''] = debuts.sort();
  if (erreurs.length === 0 && finDePeriode(debutA, semaines ?? 1) >= debutB) {
    erreurs.push({ champ: 'debutB', message: t('lab.periodOverlap') });
  }
  return erreurs.length > 0 ? echec(erreurs) : reussi({ debutA, debutB, semaines: semaines ?? 1 });
}

function bandeDe(rpe: number | null): BandeEffort {
  if (rpe === null || rpe < 1 || rpe > 10) return 'inconnu';
  return rpe <= 4 ? 'facile' : rpe <= 7 ? 'soutenu' : 'dur';
}

/** Une période, à partir de son lundi. */
export function lireBloc(sorties: readonly SeanceDeBloc[], debut: string, semaines: number, aujourdhui: string): Bloc {
  const fin = finDePeriode(debut, semaines);
  const dans = uneFois(sorties).filter(({ date }) => date >= debut && date <= fin);
  const courues = courses(dans);
  const secondes: Record<BandeEffort, number> = { facile: 0, soutenu: 0, dur: 0, inconnu: 0 };
  for (const { rpe, dureeS } of dans) secondes[bandeDe(rpe)] += dureeS;
  const jours = new Set(dans.map(({ date }) => date));
  let joursSansSeance = 0;
  for (let jour = debut; jour <= fin && jour < aujourdhui; jour = ajouterJoursIso(jour, 1)) {
    if (!jours.has(jour)) joursSansSeance += 1;
  }
  const minutes = (bande: BandeEffort) => Math.round(secondes[bande] / 60);
  return {
    debut,
    fin,
    courses: courues.length,
    distanceM: metresCourus(courues),
    dureeCourseS: courues.reduce((total, { dureeS }) => total + dureeS, 0),
    plusLongueM: Math.max(0, ...courues.map(({ distanceM }) => distanceM)),
    seances: dans.length,
    declarees: dans.filter(({ origine }) => sourceDe(origine) === 'declaree').length,
    dureeS: dans.reduce((total, { dureeS }) => total + dureeS, 0),
    charge: chargeComparable(dans),
    sansEffort: chargeCumulee(dans).inconnues,
    joursSansSeance,
    minutes: {
      facile: minutes('facile'),
      soutenu: minutes('soutenu'),
      dur: minutes('dur'),
      inconnu: minutes('inconnu'),
    },
  };
}

/** `depuis` : premier jour que la personne qui lit peut voir ; null si elle voit tout. */
export function comparerBlocs(
  sorties: readonly SeanceDeBloc[],
  { debutA, debutB, semaines }: ChoixPeriodes,
  aujourdhui: string,
  depuis: string | null = null,
): ComparaisonBlocs {
  const avant = lireBloc(sorties, debutA, semaines, aujourdhui);
  const apres = lireBloc(sorties, debutB, semaines, aujourdhui);
  const reserves: ReserveBlocs[] = [];
  if (apres.fin >= aujourdhui) reserves.push('periode-en-cours');
  if (avant.seances === 0 || apres.seances === 0) reserves.push('periode-vide');
  if (depuis !== null && avant.debut < depuis) reserves.push('avant-suivi');
  if (avant.sansEffort > 0 || apres.sansEffort > 0) reserves.push('effort-incomplet');
  return { avant, apres, reserves };
}
