/**
 * Tableau de bord de progression : seulement des données réelles de la personne
 * (séances marquées faites, sorties importées, records saisis). Fonctions pures.
 */
import { ajouterJours, lundiDe, type DateIso } from './dates';
import type { Plan, SeancePlan } from './plan/types';

/** Résumé d'une sortie importée. Aucune coordonnée GPS n'est gardée. */
export interface Sortie {
  id: string;
  date: DateIso;
  distanceM: number;
  dureeS: number | null;
  denivelePositifM: number | null;
}

export const epreuves = [
  { id: '1500m', nom: '1500 m', distanceM: 1500 },
  { id: '3000m', nom: '3000 m', distanceM: 3000 },
  { id: '3000m-steeple', nom: '3000 m steeple', distanceM: 3000 },
  { id: '5km', nom: '5 km', distanceM: 5000 },
  { id: '10km', nom: '10 km', distanceM: 10000 },
  { id: 'semi', nom: 'Semi-marathon', distanceM: 21097.5 },
  { id: 'marathon', nom: 'Marathon', distanceM: 42195 },
] as const;
export type EpreuveId = (typeof epreuves)[number]['id'];

export interface RecordPersonnel {
  id: string;
  epreuve: EpreuveId;
  secondes: number;
  date: DateIso;
}

export interface Activite {
  date: DateIso;
  minutes: number;
  km: number | null;
  origine: 'plan' | 'import';
}

const seancesFaites = (plan: Plan | null): SeancePlan[] =>
  plan
    ? [...plan.historique, ...plan.semaines.flatMap((s) => s.seances)].filter(
        (x) => x.etat === 'faite',
      )
    : [];

/**
 * Toutes les activités réelles. Un jour qui a une sortie importée ne compte pas en plus la
 * séance du plan marquée faite ce jour-là : la mesure importée l'emporte.
 */
export function activites(plan: Plan | null, sorties: readonly Sortie[]): Activite[] {
  const joursImportes = new Set(sorties.map((s) => s.date));
  const duPlan: Activite[] = seancesFaites(plan)
    .filter((x) => !joursImportes.has(x.date))
    .map((x) => ({ date: x.date, minutes: x.dureeMin, km: null, origine: 'plan' }));
  const importees: Activite[] = sorties.map((s) => ({
    date: s.date,
    minutes: s.dureeS !== null ? s.dureeS / 60 : 0,
    km: s.distanceM / 1000,
    origine: 'import',
  }));
  return [...duPlan, ...importees].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export interface SemaineVolume {
  lundi: DateIso;
  minutes: number;
  km: number;
  activites: number;
}

/** Volume des `nombre` dernières semaines, la plus ancienne d'abord, jusqu'à la semaine en cours. */
export function volumeParSemaine(
  acts: readonly Activite[],
  aujourdhui: DateIso,
  nombre = 12,
): SemaineVolume[] {
  const fin = lundiDe(aujourdhui);
  const semaines = Array.from({ length: nombre }, (_, k) => ({
    lundi: ajouterJours(fin, -7 * (nombre - 1 - k)),
    minutes: 0,
    km: 0,
    activites: 0,
  }));
  const index = new Map(semaines.map((s) => [s.lundi, s]));
  for (const a of acts) {
    const s = index.get(lundiDe(a.date));
    if (!s) continue;
    s.minutes += a.minutes;
    s.km += a.km ?? 0;
    s.activites++;
  }
  return semaines.map((s) => ({
    ...s,
    minutes: Math.round(s.minutes),
    km: Math.round(s.km * 10) / 10,
  }));
}

export interface Assiduite {
  prevues: number;
  faites: number;
  manquees: number;
  /** Part des séances passées marquées faites, ou null s'il n'y en a pas encore. */
  taux: number | null;
}

/** Séances du plan déjà passées (ou déjà marquées) : faites par rapport à prévues. */
export function assiduite(plan: Plan | null, aujourdhui: DateIso): Assiduite {
  if (!plan) return { prevues: 0, faites: 0, manquees: 0, taux: null };
  const passees = plan.semaines
    .flatMap((s) => s.seances)
    .filter((x) => x.date < aujourdhui || x.etat === 'faite' || x.etat === 'manquee');
  const faites = passees.filter((x) => x.etat === 'faite').length;
  const manquees = passees.filter((x) => x.etat === 'manquee').length;
  return {
    prevues: passees.length,
    faites,
    manquees,
    taux: passees.length ? faites / passees.length : null,
  };
}

/**
 * Régularité : nombre de semaines d'affilée avec au moins une activité, en remontant depuis
 * la semaine en cours. Une semaine en cours encore vide ne casse pas la série.
 */
export function regularite(acts: readonly Activite[], aujourdhui: DateIso): number {
  const semaines = new Set(acts.map((a) => lundiDe(a.date)));
  let lundi = lundiDe(aujourdhui);
  if (!semaines.has(lundi)) lundi = ajouterJours(lundi, -7);
  let n = 0;
  while (semaines.has(lundi)) {
    n++;
    lundi = ajouterJours(lundi, -7);
  }
  return n;
}

/** Meilleur temps par épreuve, dans l'ordre des distances. */
export function meilleursRecords(records: readonly RecordPersonnel[]): RecordPersonnel[] {
  const meilleurs = new Map<EpreuveId, RecordPersonnel>();
  for (const r of records) {
    const actuel = meilleurs.get(r.epreuve);
    if (!actuel || r.secondes < actuel.secondes) meilleurs.set(r.epreuve, r);
  }
  return epreuves.flatMap((e) => {
    const r = meilleurs.get(e.id);
    return r ? [r] : [];
  });
}

export function erreursRecord(r: Omit<RecordPersonnel, 'id'>, aujourdhui: DateIso): string[] {
  const e: string[] = [];
  const epreuve = epreuves.find((x) => x.id === r.epreuve);
  if (!epreuve) e.push('Choisissez une épreuve.');
  if (!(r.secondes > 0)) e.push('Indiquez un temps au format h:mm:ss ou mm:ss.');
  else if (epreuve && epreuve.distanceM / r.secondes > 10.5)
    e.push('Ce temps est plus rapide que le record du monde : vérifiez la saisie.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || r.date > aujourdhui)
    e.push('Indiquez une date passée.');
  return e;
}

export const aDesDonnees = (
  plan: Plan | null,
  sorties: readonly Sortie[],
  records: readonly RecordPersonnel[],
) =>
  activites(plan, sorties).length > 0 ||
  records.length > 0 ||
  assiduite(plan, '9999-12-31').manquees > 0;
