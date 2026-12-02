// Effort ressenti et charge d'entraînement.
// L'effort ressenti (1 à 10) est une auto-évaluation notée par la personne après sa sortie.
// La charge d'une sortie = durée en minutes × effort ressenti (méthode « sRPE », Foster).
// Ce sont des repères d'information sur l'entraînement, jamais un diagnostic ni un avis médical.

import { lundiDe, ajouterJours, joursEntre } from './dates.mjs';

export const ECHELLE_EFFORT = [
  { v: 1, l: 'Très facile' }, { v: 2, l: 'Très facile' }, { v: 3, l: 'Facile' }, { v: 4, l: 'Facile' },
  { v: 5, l: 'Modéré' }, { v: 6, l: 'Modéré' }, { v: 7, l: 'Difficile' }, { v: 8, l: 'Difficile' },
  { v: 9, l: 'Très difficile' }, { v: 10, l: 'Maximal' },
];
export const libelleEffort = (v) => ECHELLE_EFFORT.find((x) => x.v === v)?.l || '';
/** 1 à 10 entier, sinon null (absence de note). */
export function effortValide(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 10 ? n : undefined;
}

export const MENTION_CHARGE = 'Repère d’information calculé à partir de ton effort ressenti : ce n’est ni un diagnostic ni un avis médical.';

/** Charge d'une sortie (points) ou null si l'effort n'a pas été noté. */
export function chargeSortie(a) {
  if (!a?.effort || !(a.dureeMs > 0)) return null;
  return Math.round((a.dureeMs / 60000) * a.effort);
}

const comptees = (acts) => acts.filter((a) => !a.aVerifier && a.jour);

/** Charge par semaine (lundi → dimanche), des plus anciennes aux plus récentes, semaine en cours comprise. */
export function chargeHebdo(acts, auj, { semaines = 8 } = {}) {
  const lundiCourant = lundiDe(auj);
  const out = [];
  for (let i = semaines - 1; i >= 0; i--) {
    const lundi = ajouterJours(lundiCourant, -7 * i);
    const fin = ajouterJours(lundi, 6);
    const dans = comptees(acts).filter((a) => a.jour >= lundi && a.jour <= fin);
    const notees = dans.filter((a) => chargeSortie(a) != null);
    out.push({
      lundi, enCours: i === 0, nb: dans.length, notees: notees.length, sansEffort: dans.length - notees.length,
      charge: notees.length ? notees.reduce((s, a) => s + chargeSortie(a), 0) : null,
    });
  }
  return out;
}

/**
 * Tendance : charge des 7 derniers jours comparée à la moyenne hebdomadaire des 28 derniers jours.
 * Il faut des efforts notés sur au moins 3 des 4 dernières semaines pour comparer.
 */
export function tendanceCharge(acts, auj) {
  const notees = comptees(acts).filter((a) => chargeSortie(a) != null);
  const dans = (debut, fin) => notees.filter((a) => a.jour >= debut && a.jour <= fin);
  const aigue = dans(ajouterJours(auj, -6), auj).reduce((s, a) => s + chargeSortie(a), 0);
  const sur28 = dans(ajouterJours(auj, -27), auj);
  const chronique = Math.round(sur28.reduce((s, a) => s + chargeSortie(a), 0) / 4);
  const semainesNotees = new Set(sur28.map((a) => Math.floor(joursEntre(a.jour, auj) / 7))).size;
  if (semainesNotees < 3 || !chronique) return { aigue, chronique, ratio: null, niveau: null, semainesNotees };
  const ratio = Math.round((aigue / chronique) * 100) / 100;
  const niveau = ratio > 1.5 ? 'hausse-forte' : ratio > 1.3 ? 'hausse' : ratio < 0.8 ? 'baisse' : 'stable';
  return { aigue, chronique, ratio, niveau, semainesNotees };
}

/** Phrase d'information sur la tendance (aucune consigne médicale). */
export function texteTendance(t) {
  if (!t || t.niveau === null) return 'Note l’effort ressenti de tes sorties pendant au moins trois semaines pour voir ta tendance.';
  const ecart = Math.round((t.ratio - 1) * 100);
  switch (t.niveau) {
    case 'hausse-forte': return `Tes 7 derniers jours sont nettement au-dessus de ta moyenne des 4 dernières semaines (+${ecart} %). Une hausse rapide de la charge s’accompagne souvent de plus de fatigue : écoute tes sensations et garde des jours faciles.`;
    case 'hausse': return `Tes 7 derniers jours sont au-dessus de ta moyenne des 4 dernières semaines (+${ecart} %). Une progression graduelle est plus facile à absorber.`;
    case 'baisse': return `Tes 7 derniers jours sont plus légers que ta moyenne des 4 dernières semaines (${ecart} %) : semaine de récupération, d’affûtage ou de pause.`;
    default: return 'Tes 7 derniers jours sont dans la continuité de tes 4 dernières semaines.';
  }
}
