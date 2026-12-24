/**
 * Indicateurs de charge à partir du journal. Ce n'est pas un diagnostic : seulement des sommes et une comparaison des
 * deux semaines civiles (lundi au dimanche) autour d'une date fournie. La semaine en cours n'est pas finie : elle se
 * compare à la précédente arrêtée au même jour, sinon chaque début de semaine passerait pour un allègement.
 */

import { metresCourus, uneFois, type SortieCourable } from './comptage';

export interface SeanceCharge extends SortieCourable {
  date: string;
  dureeS: number;
}

export type Charge = 'vide' | 'reprise' | 'hausse' | 'stable' | 'baisse';

export interface SyntheseCharge {
  /** Toutes les activités, chacune une fois ; les distances qui suivent sont celles de la course à pied. */
  sorties: number;
  dureeS: number;
  distanceM: number;
  semaineM: number;
  semainePrecedenteM: number;
  /** Semaine précédente, du lundi au même jour de la semaine qu'aujourd'hui. */
  semainePrecedenteMemeJourM: number;
  charge: Charge;
}

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Lundi de la semaine civile de `dateIso`, ou null si la date n'est pas AAAA-MM-JJ. */
export function lundiDe(dateIso: string): string | null {
  const m = DATE.exec(dateIso);
  if (!m) return null;
  const annee = Number(m[1]);
  const mois = Number(m[2]);
  const jour = Number(m[3]);
  const utc = new Date(Date.UTC(annee, mois - 1, jour));
  if (utc.getUTCFullYear() !== annee || utc.getUTCMonth() !== mois - 1 || utc.getUTCDate() !== jour) return null;
  const delta = utc.getUTCDay() === 0 ? -6 : 1 - utc.getUTCDay();
  utc.setUTCDate(utc.getUTCDate() + delta);
  return utc.toISOString().slice(0, 10);
}

function ajouterJours(dateIso: string, jours: number): string {
  const [annee, mois, jour] = dateIso.split('-').map(Number);
  const utc = new Date(Date.UTC(annee ?? 0, (mois ?? 1) - 1, jour ?? 1));
  utc.setUTCDate(utc.getUTCDate() + jours);
  return utc.toISOString().slice(0, 10);
}

export function syntheseCharge(seances: readonly SeanceCharge[], aujourdhui: string): SyntheseCharge {
  const lundi = lundiDe(aujourdhui);
  const debutPrecedent = lundi ? ajouterJours(lundi, -7) : null;
  const memeJourPrecedent = lundi ? ajouterJours(aujourdhui, -7) : null;
  let sorties = 0;
  let distanceM = 0;
  let dureeS = 0;
  let semaineM = 0;
  let semainePrecedenteM = 0;
  let semainePrecedenteMemeJourM = 0;
  for (const seance of uneFois(seances)) {
    if (!lundiDe(seance.date) || seance.distanceM < 0 || seance.dureeS < 0) continue;
    const metres = metresCourus([seance]);
    sorties += 1;
    distanceM += metres;
    dureeS += seance.dureeS;
    if (lundi && seance.date >= lundi && seance.date <= aujourdhui) semaineM += metres;
    if (debutPrecedent && lundi && seance.date >= debutPrecedent && seance.date < lundi) {
      semainePrecedenteM += metres;
      if (memeJourPrecedent && seance.date <= memeJourPrecedent) semainePrecedenteMemeJourM += metres;
    }
  }
  return {
    sorties,
    distanceM,
    dureeS,
    semaineM,
    semainePrecedenteM,
    semainePrecedenteMemeJourM,
    charge: chargeDe(sorties, semaineM, semainePrecedenteM, semainePrecedenteMemeJourM),
  };
}

function chargeDe(sorties: number, semaine: number, precedente: number, memeJour: number): Charge {
  if (sorties === 0) return 'vide';
  if (precedente === 0) return semaine > 0 ? 'reprise' : 'stable';
  if (semaine * 10 > memeJour * 11) return 'hausse';
  if (semaine * 10 < memeJour * 9) return 'baisse';
  return 'stable';
}
