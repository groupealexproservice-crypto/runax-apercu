/**
 * Saison d'une personne : ce qui se contredit autour de ses courses, et ce qui est prévu la semaine d'avant chacune.
 * Fonctions pures, sur des jours civils. Rien n'est changé ici : la page dit la règle, la personne décide.
 *
 * Trois règles, les seules :
 * - deux courses ou plus le même jour ;
 * - une séance dure la veille d'une course A ;
 * - une séance dure le jour d'une course.
 *
 * Une séance est dure quand le plan le dit : répétitions, seuil, côtes ou sortie longue. Une séance dont la nature n'est
 * pas gardée (une durée seule, saisie dans le laboratoire) n'entre dans aucune règle : elle ne se devine pas.
 */
import type { PrioriteObjectif } from './objectifs';
import type { TypeSeance } from './plan';
import { ajouterJoursIso } from './validation';

const TYPES_DURS: ReadonlySet<TypeSeance> = new Set(['fractionne', 'seuil', 'cotes', 'sortie-longue']);

export const estSeanceDure = (type: TypeSeance): boolean => TYPES_DURS.has(type);

export interface CourseDeSaison {
  date: string;
  priorite: PrioriteObjectif;
}

export interface SeanceDeSaison {
  date: string;
  /** Null quand la nature de la séance n'est pas gardée. */
  dure: boolean | null;
}

/** Un conflit porte la date où il se règle : celle des courses, ou celle de la séance. */
export type ConflitDeSaison<C, S> =
  | { regle: 'memeJour'; date: string; courses: C[] }
  | { regle: 'veille' | 'jour'; date: string; courses: C[]; seances: S[] };

/** Conflits dans l'ordre des dates ; pour une même course, la veille, puis le jour. */
export function conflitsDeSaison<C extends CourseDeSaison, S extends SeanceDeSaison>(
  courses: readonly C[],
  seances: readonly S[],
): ConflitDeSaison<C, S>[] {
  const dures = (date: string) => seances.filter((s) => s.dure === true && s.date === date);
  return [...new Set(courses.map((c) => c.date))].sort().flatMap((date) => {
    const duJour = courses.filter((c) => c.date === date);
    const principales = duJour.filter((c) => c.priorite === 'A');
    const veille = ajouterJoursIso(date, -1);
    const conflits: ConflitDeSaison<C, S>[] = [];
    if (principales.length > 0 && dures(veille).length > 0) {
      conflits.push({ regle: 'veille', date: veille, courses: principales, seances: dures(veille) });
    }
    if (duJour.length > 1) conflits.push({ regle: 'memeJour', date, courses: duJour });
    if (dures(date).length > 0) conflits.push({ regle: 'jour', date, courses: duJour, seances: dures(date) });
    return conflits;
  });
}

export interface SemaineDAvant<S> {
  /** Premier et dernier des sept jours qui précèdent la course. */
  debut: string;
  fin: string;
  /** Cette semaine a commencé : ce qui est passé n'y est plus. */
  entamee: boolean;
  seances: S[];
  dures: number;
}

/** Ce qui est prévu pendant les sept jours d'avant une course, à partir d'aujourd'hui. Null le jour même et après. */
export function semaineDAvant<S extends SeanceDeSaison>(
  date: string,
  seances: readonly S[],
  aujourdhui: string,
): SemaineDAvant<S> | null {
  if (date <= aujourdhui) return null;
  const debut = ajouterJoursIso(date, -7);
  const fin = ajouterJoursIso(date, -1);
  const prevues = seances.filter((s) => s.date >= debut && s.date <= fin && s.date >= aujourdhui);
  return {
    debut,
    fin,
    entamee: debut < aujourdhui,
    seances: prevues,
    dures: prevues.filter((s) => s.dure === true).length,
  };
}
