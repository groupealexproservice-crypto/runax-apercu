/**
 * Fenêtres glissantes de 7 jours, lues dans le journal.
 * Distinctes des semaines civiles de syntheseCharge : elles suivent la même borne que les alertes de charge.
 * Aucun point n'est estimé.
 */

import { chargeSeance, HAUSSE_CHARGE } from './charge';
import { courses, metresCourus, uneFois, type SortieCourable } from './comptage';
import { ajouterJoursIso } from './validation';

export const SEMAINES_SUIVI = 8;

export interface SeanceSuivie extends SortieCourable {
  date: string;
  dureeS: number;
  rpe: number | null;
}

export interface SemaineSuivie {
  /** Dernier jour inclus de la fenêtre. */
  fin: string;
  /** Jour exclu, juste avant les sept jours comptés. */
  debutExclus: string;
  /** Courses à pied seulement : leur nombre, leur distance et leur durée. */
  courses: number;
  distanceM: number;
  dureeCourseS: number;
  /** Toutes les activités, chacune une fois. */
  dureeS: number;
  charge: number | null;
  seances: number;
  sansRpe: number;
}

export interface BandeIntensite {
  id: 'facile' | 'modere' | 'eleve' | 'sans-rpe';
  libelle: string;
  seances: number;
  distanceM: number;
}

export interface TendanceCharge {
  code: 'insuffisant' | 'stable' | 'hausse' | 'baisse';
  message: string;
}

export interface EcartVolume {
  viseMin: number | null;
  faitMin: number;
  ecartMin: number | null;
}

function dansFenetre(date: string, debutExclus: string, fin: string): boolean {
  return date > debutExclus && date <= fin;
}

/** Fenêtres successives, de la plus ancienne à la plus récente. Le jour frontière appartient à la fenêtre la plus ancienne. */
export function semainesDe(seances: SeanceSuivie[], aujourdhui: string, nombre = SEMAINES_SUIVI): SemaineSuivie[] {
  const compte = Math.min(Math.max(Math.trunc(nombre), 1), 12);
  const comptees = uneFois(seances);
  const fenetres: SemaineSuivie[] = [];
  let fin = aujourdhui;
  for (let i = 0; i < compte; i += 1) {
    const debutExclus = ajouterJoursIso(fin, -7);
    const dans = comptees.filter((seance) => dansFenetre(seance.date, debutExclus, fin));
    const courues = courses(dans);
    fenetres.push({
      fin,
      debutExclus,
      courses: courues.length,
      distanceM: metresCourus(courues),
      dureeCourseS: courues.reduce((total, seance) => total + seance.dureeS, 0),
      dureeS: dans.reduce((total, seance) => total + seance.dureeS, 0),
      charge: chargeComplete(dans),
      seances: dans.length,
      sansRpe: dans.filter((seance) => chargeSeance(seance.rpe, seance.dureeS) === null).length,
    });
    fin = debutExclus;
  }
  return fenetres.reverse();
}

function chargeComplete(seances: readonly SeanceSuivie[]): number | null {
  if (seances.length === 0) return 0;
  let total = 0;
  for (const seance of seances) {
    const charge = chargeSeance(seance.rpe, seance.dureeS);
    if (charge === null) return null;
    total += charge;
  }
  return total;
}

export function chargeRecente(seances: SeanceSuivie[], aujourdhui: string): number | null {
  return semainesDe(seances, aujourdhui, 1)[0]?.charge ?? null;
}

/** Répartition des séances de la période suivie. Les quatre bandes sont toujours présentes, même à zéro. */
export function repartitionIntensite(
  seances: SeanceSuivie[],
  aujourdhui: string,
  nombre = SEMAINES_SUIVI,
): BandeIntensite[] {
  const compte = Math.min(Math.max(Math.trunc(nombre), 1), 12);
  const debutExclus = ajouterJoursIso(aujourdhui, -7 * compte);
  const bandes: BandeIntensite[] = [
    { id: 'facile', libelle: 'Facile (1 à 4)', seances: 0, distanceM: 0 },
    { id: 'modere', libelle: 'Soutenu (5 à 7)', seances: 0, distanceM: 0 },
    { id: 'eleve', libelle: 'Très dur (8 à 10)', seances: 0, distanceM: 0 },
    { id: 'sans-rpe', libelle: 'Sans effort noté', seances: 0, distanceM: 0 },
  ];
  for (const seance of uneFois(seances)) {
    if (!dansFenetre(seance.date, debutExclus, aujourdhui)) continue;
    const bande =
      seance.rpe === null || seance.rpe < 1 || seance.rpe > 10
        ? bandes[3]
        : seance.rpe <= 4
          ? bandes[0]
          : seance.rpe <= 7
            ? bandes[1]
            : bandes[2];
    if (!bande) continue;
    bande.seances += 1;
    bande.distanceM += metresCourus([seance]);
  }
  return bandes;
}

export function tendanceCharge(semaines: SemaineSuivie[]): TendanceCharge {
  const recente = semaines.at(-1);
  const precedente = semaines.at(-2);
  if (!recente || !precedente || recente.charge === null || precedente.charge === null || precedente.charge === 0) {
    return {
      code: 'insuffisant',
      message:
        recente && recente.charge !== null && recente.charge > 0
          ? 'Les 7 jours d’avant n’ont pas de charge notée. La comparaison attend une deuxième fenêtre.'
          : 'Pas encore de charge calculée sur deux fenêtres de 7 jours. Notez l’effort ressenti de vos séances.',
    };
  }
  if (precedente.charge > 0 && recente.charge > precedente.charge * HAUSSE_CHARGE) {
    return {
      code: 'hausse',
      message: 'La charge des 7 derniers jours dépasse de plus de 30 % celle des 7 jours d’avant.',
    };
  }
  if (recente.charge !== null && precedente.charge > 0 && recente.charge < precedente.charge * 0.7) {
    return {
      code: 'baisse',
      message: 'La charge des 7 derniers jours est nettement sous celle des 7 jours d’avant.',
    };
  }
  return {
    code: 'stable',
    message: 'La charge des 7 derniers jours reste proche de celle des 7 jours d’avant.',
  };
}

function chargeDuJour(seances: readonly SeanceSuivie[], jour: string): number | null {
  const dans = uneFois(seances).filter((seance) => seance.date === jour);
  if (dans.length === 0) return 0;
  let total = 0;
  for (const seance of dans) {
    const charge = chargeSeance(seance.rpe, seance.dureeS);
    if (charge === null) return null;
    total += charge;
  }
  return total;
}

function chargesQuotidiennes(seances: readonly SeanceSuivie[], aujourdhui: string, jours: number): (number | null)[] {
  return Array.from({ length: jours }, (_, index) =>
    chargeDuJour(seances, ajouterJoursIso(aujourdhui, index - (jours - 1))),
  );
}

function chargesConnues(jours: readonly (number | null)[]): number[] | null {
  const connues: number[] = [];
  for (const charge of jours) {
    if (charge === null) return null;
    connues.push(charge);
  }
  return connues;
}

function ecartType(valeurs: readonly number[]): number {
  const moyenne = valeurs.reduce((total, valeur) => total + valeur, 0) / valeurs.length;
  const variance = valeurs.reduce((total, valeur) => total + (valeur - moyenne) ** 2, 0) / valeurs.length;
  return Math.sqrt(variance);
}

export interface LectureMonotonie {
  /** Pour le texte dans la langue de la page (lib/i18n/textes/performance.ts). */
  code: 'peu-de-jours' | 'sans-variation' | 'charge-incomplete' | 'calculee';
  ok: boolean;
  message: string;
  monotonie: number | null;
  contrainte: number | null;
}

/** Monotonie et contrainte de Foster. Moins de 3 jours chargés, ou un écart nul : pas de division. */
export function monotonieDe(seances: readonly SeanceSuivie[], aujourdhui: string): LectureMonotonie {
  const jours = chargesConnues(chargesQuotidiennes(seances, aujourdhui, 7));
  if (jours === null) {
    return {
      code: 'charge-incomplete',
      ok: false,
      message: 'Une séance de la semaine n’a pas d’effort ressenti. La monotonie n’est pas calculée.',
      monotonie: null,
      contrainte: null,
    };
  }
  const actifs = jours.filter((charge) => charge > 0).length;
  if (actifs < 3) {
    return {
      code: 'peu-de-jours',
      ok: false,
      message: 'Moins de 3 jours avec une charge notée. La monotonie n’est pas calculée.',
      monotonie: null,
      contrainte: null,
    };
  }
  const ecart = ecartType(jours);
  if (ecart === 0) {
    return {
      code: 'sans-variation',
      ok: false,
      message: 'Les charges de la semaine ne varient pas. La monotonie n’est pas calculée.',
      monotonie: null,
      contrainte: null,
    };
  }
  const moyenne = jours.reduce((total, valeur) => total + valeur, 0) / jours.length;
  const monotonie = moyenne / ecart;
  const somme = jours.reduce((total, valeur) => total + valeur, 0);
  return {
    code: 'calculee',
    ok: true,
    message: 'Monotonie et contrainte calculées sur les 7 charges quotidiennes notées.',
    monotonie,
    contrainte: somme * monotonie,
  };
}

export interface LectureAcwr {
  /** Pour le texte dans la langue de la page (lib/i18n/textes/performance.ts). */
  code: 'historique-court' | 'chronique-nulle' | 'charge-incomplete' | 'calcule';
  ok: boolean;
  message: string;
  valeur: number | null;
}

/**
 * Semaine comparée à la semaine moyenne des 28 jours.
 * Seulement après 28 jours réels de journal, et seulement si la charge chronique est positive.
 */
export function acwrDe(seances: readonly SeanceSuivie[], aujourdhui: string): LectureAcwr {
  const dates = seances.map((seance) => seance.date).sort();
  const premiere = dates[0];
  if (!premiere || premiere > ajouterJoursIso(aujourdhui, -27)) {
    return {
      code: 'historique-court',
      ok: false,
      message: 'Il faut 28 jours de journal réel avant de comparer la semaine à la moyenne.',
      valeur: null,
    };
  }
  const joursAigus = chargesConnues(chargesQuotidiennes(seances, aujourdhui, 7));
  const joursChroniques = chargesConnues(chargesQuotidiennes(seances, aujourdhui, 28));
  if (joursAigus === null || joursChroniques === null) {
    return {
      code: 'charge-incomplete',
      ok: false,
      message: 'Une séance des 28 jours n’a pas d’effort ressenti. Le rapport n’est pas calculé.',
      valeur: null,
    };
  }
  const aigue = joursAigus.reduce((total, valeur) => total + valeur, 0);
  const chronique = joursChroniques.reduce((total, valeur) => total + valeur, 0) / 4;
  if (chronique <= 0) {
    return {
      code: 'chronique-nulle',
      ok: false,
      message: 'La charge des 28 jours est nulle. Le rapport n’est pas calculé.',
      valeur: null,
    };
  }
  return {
    code: 'calcule',
    ok: true,
    message: 'Semaine comparée à la semaine moyenne des 28 jours.',
    valeur: aigue / chronique,
  };
}

export function volumeMetres(seances: readonly SeanceSuivie[], aujourdhui: string, jours: number): number {
  const debut = ajouterJoursIso(aujourdhui, -jours);
  return metresCourus(seances.filter((seance) => seance.date > debut && seance.date <= aujourdhui));
}

/** Aucun seuil de zones n'est calibré dans le journal. Le libellé reste celui-ci. */
export const ZONES_NON_CALIBREES = 'Seuils à calibrer';

/** Compare les minutes réellement courues sur 7 jours au volume déclaré dans le profil. */
export function ecartVolume(viseMin: number | null, seances: SeanceSuivie[], aujourdhui: string): EcartVolume {
  const faite = semainesDe(seances, aujourdhui, 1)[0];
  const faitMin = Math.round((faite?.dureeCourseS ?? 0) / 60);
  if (viseMin === null) return { viseMin: null, faitMin, ecartMin: null };
  return { viseMin, faitMin, ecartMin: faitMin - viseMin };
}
