/**
 * Deux périodes d'entraînement côte à côte (Performance Lab). Fonctions pures : des sommes tirées du journal, sans note
 * ni verdict. Une semaine va du lundi au dimanche ; les deux blocs ont la même longueur et ne se chevauchent pas.
 */
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { chargeSeance } from './charge';
import { courses, metresCourus, uneFois, type SortieCourable } from './comptage';
import { lundiDe } from './performance';
import { ajouterJoursIso, echec, estDateIso, reussi, type ErreurChamp, type Resultat } from './validation';

export const SEMAINES_BLOC_MAX = 12;
/** Au-delà de cette part de séances sans effort noté, la charge d'un bloc n'est pas donnée. */
export const PART_SANS_EFFORT_MAX = 0.25;

export interface SeanceDeBloc extends SortieCourable {
  id: string;
  date: string;
  dureeS: number;
  rpe: number | null;
}

export interface ChoixBlocs {
  debutA: string;
  debutB: string;
  semaines: number;
}

export interface Bloc {
  debut: string;
  fin: string;
  courses: number;
  distanceM: number;
  dureeCourseS: number;
  plusLongueM: number;
  /** Toutes les activités, chacune une fois. */
  seances: number;
  dureeS: number;
  /** Effort × minutes ; null quand trop de séances n'ont pas d'effort noté. */
  charge: number | null;
  sansEffort: number;
  joursSansSeance: number;
  minutes: { facile: number; soutenu: number; dur: number; inconnu: number };
}

export const RESERVES_BLOCS = ['bloc-en-cours', 'bloc-vide', 'effort-incomplet'] as const;
export type ReserveBlocs = (typeof RESERVES_BLOCS)[number];

/** Les dernières semaines finies, et autant de semaines juste avant. */
export function blocsParDefaut(aujourdhui: string, semaines = 4): ChoixBlocs {
  const lundi = lundiDe(aujourdhui) ?? aujourdhui;
  return {
    debutA: ajouterJoursIso(lundi, -14 * semaines),
    debutB: ajouterJoursIso(lundi, -7 * semaines),
    semaines,
  };
}

export function validerBlocs(
  saisie: { debutA: string; debutB: string; semaines: string },
  aujourdhui: string,
  langue: Locale,
): Resultat<ChoixBlocs> {
  const t = getT(langue);
  const erreurs: ErreurChamp[] = [];
  const lire = (champ: 'debutA' | 'debutB'): string => {
    const date = saisie[champ].trim();
    if (estDateIso(date) && date <= aujourdhui) return lundiDe(date) ?? date;
    erreurs.push({ champ, message: t('lab.errors.blockDate') });
    return '';
  };
  const [un, deux] = [lire('debutA'), lire('debutB')];
  const semaines = /^\d{1,2}$/.test(saisie.semaines.trim()) ? Number(saisie.semaines) : 0;
  if (semaines < 1 || semaines > SEMAINES_BLOC_MAX) {
    erreurs.push({ champ: 'semaines', message: t('lab.errors.blockWeeks', { max: SEMAINES_BLOC_MAX }) });
  }
  const [debutA, debutB] = un <= deux ? [un, deux] : [deux, un];
  if (erreurs.length === 0 && ajouterJoursIso(debutA, 7 * semaines) > debutB) {
    erreurs.push({ champ: 'debutB', message: t('lab.errors.blockOverlap') });
  }
  return erreurs.length > 0 ? echec(erreurs) : reussi({ debutA, debutB, semaines });
}

/** Une période, à partir de son lundi. Sa charge n'est donnée que si l'effort est noté sur assez de séances. */
export function lireBloc(sorties: readonly SeanceDeBloc[], debut: string, semaines: number): Bloc {
  const fin = ajouterJoursIso(debut, 7 * semaines - 1);
  const dans = uneFois(sorties).filter((sortie) => sortie.date >= debut && sortie.date <= fin);
  const courues = courses(dans);
  const secondes = { facile: 0, soutenu: 0, dur: 0, inconnu: 0 };
  let charge = 0;
  let sansEffort = 0;
  for (const { rpe, dureeS } of dans) {
    const apport = chargeSeance(rpe, dureeS);
    if (apport === null || rpe === null) {
      sansEffort += 1;
      secondes.inconnu += dureeS;
      continue;
    }
    charge += apport;
    secondes[rpe <= 4 ? 'facile' : rpe <= 7 ? 'soutenu' : 'dur'] += dureeS;
  }
  const minutes = (valeur: number) => Math.round(valeur / 60);
  return {
    debut,
    fin,
    courses: courues.length,
    distanceM: metresCourus(courues),
    dureeCourseS: courues.reduce((total, { dureeS }) => total + dureeS, 0),
    plusLongueM: Math.max(0, ...courues.map(({ distanceM }) => distanceM)),
    seances: dans.length,
    dureeS: dans.reduce((total, { dureeS }) => total + dureeS, 0),
    charge: sansEffort > dans.length * PART_SANS_EFFORT_MAX ? null : charge,
    sansEffort,
    joursSansSeance: 7 * semaines - new Set(dans.map(({ date }) => date)).size,
    minutes: {
      facile: minutes(secondes.facile),
      soutenu: minutes(secondes.soutenu),
      dur: minutes(secondes.dur),
      inconnu: minutes(secondes.inconnu),
    },
  };
}

export function comparerBlocs(
  sorties: readonly SeanceDeBloc[],
  { debutA, debutB, semaines }: ChoixBlocs,
  aujourdhui: string,
): { avant: Bloc; apres: Bloc; reserves: ReserveBlocs[] } {
  const [avant, apres] = [lireBloc(sorties, debutA, semaines), lireBloc(sorties, debutB, semaines)];
  const reserves: ReserveBlocs[] = [];
  if (apres.fin >= aujourdhui) reserves.push('bloc-en-cours');
  if (avant.seances === 0 || apres.seances === 0) reserves.push('bloc-vide');
  if (avant.charge === null || apres.charge === null) reserves.push('effort-incomplet');
  return { avant, apres, reserves };
}
