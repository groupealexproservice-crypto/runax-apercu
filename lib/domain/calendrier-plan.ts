/**
 * Calendrier d'un plan d'exemple : chaque séance reçoit une date, à partir du lundi choisi pour la première semaine.
 *
 * Fonction pure. Les dates sont manipulées en UTC, sans fuseau horaire, pour qu'aucun décalage n'apparaisse.
 * Le calendrier ne tient pas compte des autres engagements de la personne et ne crée aucun rappel.
 */

import { dateObjectifMax } from './objectifs';
import { NOMS_JOURS, type Jour, type PlanGenere, type SeancePlan } from './plan';

export interface SeanceDatee {
  /** Date de la séance, au format AAAA-MM-JJ. */
  date: string;
  jour: Jour;
  nomJour: string;
  titre: string;
  dureeMin: number;
  type: SeancePlan['type'];
}

export interface SemaineDatee {
  numero: number;
  /** Lundi de la semaine, au format AAAA-MM-JJ. */
  debut: string;
  /** Dimanche de la semaine, au format AAAA-MM-JJ. */
  fin: string;
  allegee: boolean;
  seances: SeanceDatee[];
}

const FORMAT_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const JOUR_MS = 24 * 60 * 60 * 1000;

/** Lit une date AAAA-MM-JJ en UTC. Renvoie null si le texte n'est pas une date réelle (le 30 février, par exemple). */
function lireDate(texte: string): Date | null {
  const correspondance = FORMAT_ISO.exec(texte);
  if (!correspondance) return null;
  const annee = Number(correspondance[1]);
  const mois = Number(correspondance[2]);
  const jour = Number(correspondance[3]);
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  // Date.UTC ramène le 30 février au 1er ou au 2 mars : on vérifie que la date relue est la même.
  if (date.getUTCFullYear() !== annee || date.getUTCMonth() !== mois - 1 || date.getUTCDate() !== jour) return null;
  return date;
}

function versTexte(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Lundi de la semaine qui contient cette date, au format AAAA-MM-JJ. Renvoie null si la date est invalide. */
export function lundiDeLaSemaine(texte: string): string | null {
  const date = lireDate(texte);
  if (!date) return null;
  const decalage = (date.getUTCDay() + 6) % 7; // lundi = 0, …, dimanche = 6
  return versTexte(new Date(date.getTime() - decalage * JOUR_MS));
}

/** Séances datées d'un plan placé au calendrier, sans ses jours de repos ; aucune s'il n'y est pas. */
export function seancesPlacees(plan: PlanGenere): SeanceDatee[] {
  const semaines = plan.debut ? calendrierDuPlan(plan, plan.debut) : [];
  return semaines.flatMap(({ seances }) => seances.filter(({ type }) => type !== 'repos'));
}

/**
 * Lundi où un plan peut entrer au calendrier de la personne : celui de la semaine de cette date. Null si la date n'existe
 * pas, ou si elle est plus lointaine qu'un objectif ne peut l'être.
 */
export function lundiDePlacement(date: string, maintenant: Date): string | null {
  const lundi = lundiDeLaSemaine(date);
  return lundi !== null && lundi <= dateObjectifMax(maintenant, 'America/Montreal') ? lundi : null;
}

/**
 * Place les séances du plan dans ses semaines, à partir du lundi indiqué (AAAA-MM-JJ).
 * Lève une RangeError si la date n'est pas un lundi réel : utiliser `lundiDeLaSemaine` avant.
 */
export function calendrierDuPlan(plan: PlanGenere, lundi: string): SemaineDatee[] {
  const premier = lireDate(lundi);
  if (!premier || premier.getUTCDay() !== 1) {
    throw new RangeError('Le calendrier commence un lundi, au format AAAA-MM-JJ.');
  }
  return plan.semaines.map((semaine, index) => {
    const debut = new Date(premier.getTime() + index * 7 * JOUR_MS);
    const fin = new Date(debut.getTime() + 6 * JOUR_MS);
    return {
      numero: semaine.numero,
      debut: versTexte(debut),
      fin: versTexte(fin),
      allegee: semaine.allegee,
      seances: [...semaine.seances]
        .sort((a, b) => a.jour - b.jour)
        .map((seance) => ({
          date: versTexte(new Date(debut.getTime() + seance.jour * JOUR_MS)),
          jour: seance.jour,
          nomJour: NOMS_JOURS[seance.jour],
          titre: seance.titre,
          dureeMin: seance.dureeMin,
          type: seance.type,
        })),
    };
  });
}
