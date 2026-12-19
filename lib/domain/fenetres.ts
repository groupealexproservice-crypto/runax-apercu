/**
 * Fenêtres glissantes de 7 jours, lues dans le journal.
 * Distinctes des semaines civiles de syntheseCharge : elles suivent la même borne que les alertes de charge.
 * Aucun point n'est estimé.
 */

import { chargeSeance, HAUSSE_CHARGE } from './charge';
import { ajouterJoursIso } from './validation';

export const SEMAINES_SUIVI = 8;

export interface SeanceSuivie {
  date: string;
  distanceM: number;
  dureeS: number;
  rpe: number | null;
}

export interface SemaineSuivie {
  /** Dernier jour inclus de la fenêtre. */
  fin: string;
  /** Jour exclu, juste avant les sept jours comptés. */
  debutExclus: string;
  distanceM: number;
  dureeS: number;
  charge: number;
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
  const fenetres: SemaineSuivie[] = [];
  let fin = aujourdhui;
  for (let i = 0; i < compte; i += 1) {
    const debutExclus = ajouterJoursIso(fin, -7);
    const dans = seances.filter((seance) => dansFenetre(seance.date, debutExclus, fin));
    fenetres.push({
      fin,
      debutExclus,
      distanceM: dans.reduce((total, seance) => total + seance.distanceM, 0),
      dureeS: dans.reduce((total, seance) => total + seance.dureeS, 0),
      charge: dans.reduce((total, seance) => total + (chargeSeance(seance.rpe, seance.dureeS) ?? 0), 0),
      seances: dans.length,
      sansRpe: dans.filter((seance) => chargeSeance(seance.rpe, seance.dureeS) === null).length,
    });
    fin = debutExclus;
  }
  return fenetres.reverse();
}

export function chargeRecente(seances: SeanceSuivie[], aujourdhui: string): number {
  return semainesDe(seances, aujourdhui, 1)[0]?.charge ?? 0;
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
  for (const seance of seances) {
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
    bande.distanceM += seance.distanceM;
  }
  return bandes;
}

export function tendanceCharge(semaines: SemaineSuivie[]): TendanceCharge {
  const recente = semaines.at(-1);
  const precedente = semaines.at(-2);
  if (!recente || !precedente || (recente.charge === 0 && precedente.charge === 0)) {
    return {
      code: 'insuffisant',
      message: 'Pas encore de charge calculée sur deux fenêtres de 7 jours. Notez l’effort ressenti de vos séances.',
    };
  }
  if (precedente.charge > 0 && recente.charge > precedente.charge * HAUSSE_CHARGE) {
    return {
      code: 'hausse',
      message: 'La charge des 7 derniers jours dépasse de plus de 30 % celle des 7 jours d’avant.',
    };
  }
  if (precedente.charge > 0 && recente.charge < precedente.charge * 0.7) {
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

/** Compare les minutes réellement courues sur 7 jours au volume déclaré dans le profil. */
export function ecartVolume(viseMin: number | null, seances: SeanceSuivie[], aujourdhui: string): EcartVolume {
  const faite = semainesDe(seances, aujourdhui, 1)[0];
  const faitMin = Math.round((faite?.dureeS ?? 0) / 60);
  if (viseMin === null) return { viseMin: null, faitMin, ecartMin: null };
  return { viseMin, faitMin, ecartMin: faitMin - viseMin };
}
