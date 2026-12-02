// Statistiques et records, calculés uniquement à partir des sorties enregistrées.
// Entrée : résumés d'activité { id, titre, sport, debut (ms), jour (AAAA-MM-JJ), distanceM, dureeMs, complet, efforts }.

import { lundiDe, ajouterJours, premierDuMois, ajouterMois, joursEntre } from './dates.mjs';
import { DISTANCES_EFFORTS, LIBELLES_EFFORTS } from './track.mjs';
import { sport } from './sports.mjs';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function libelleSemaine(lundi) {
  const [, m, j] = lundi.split('-').map(Number);
  return `${j} ${MOIS[m - 1]}`;
}
function libelleMois(iso) {
  const [a, m] = iso.split('-').map(Number);
  return `${MOIS[m - 1]} ${a}`;
}

/**
 * Périodes (semaines ou mois) de la plus ancienne à la plus récente, se terminant par la période en cours.
 * Une période sans sortie a nb = 0 et distanceM = null (jamais un zéro inventé pour la distance).
 */
/** Une sortie « à vérifier » (doublon possible) ne compte pas tant que l'athlète n'a pas choisi. */
export const comptees = (activites) => activites.filter((a) => !a.aVerifier);

export function periodes(toutes, type, n, aujourdhui) {
  const activites = comptees(toutes);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    let debut, fin, libelle;
    if (type === 'mois') {
      debut = ajouterMois(premierDuMois(aujourdhui), -i);
      fin = ajouterJours(ajouterMois(debut, 1), -1);
      libelle = libelleMois(debut);
    } else {
      debut = ajouterJours(lundiDe(aujourdhui), -7 * i);
      fin = ajouterJours(debut, 6);
      libelle = libelleSemaine(debut);
    }
    const dans = activites.filter((a) => a.jour >= debut && a.jour <= fin);
    const mesurees = dans.filter((a) => Number.isFinite(a.distanceM));
    out.push({
      debut, fin, libelle, enCours: i === 0,
      nb: dans.length,
      nbIncompletes: dans.filter((a) => !a.complet).length,
      distanceM: mesurees.length ? mesurees.reduce((s, a) => s + a.distanceM, 0) : null,
      dureeMs: dans.reduce((s, a) => s + (a.dureeMs || 0), 0),
    });
  }
  return out;
}

/** Évolution entre la dernière période complète et la précédente (null si l'une n'a pas de distance). */
export function evolution(liste) {
  const completes = liste.filter((p) => !p.enCours);
  if (completes.length < 2) return null;
  const [a, b] = completes.slice(-2);
  if (!a.distanceM || b.distanceM == null) return null;
  return { precedente: a, derniere: b, ecartM: b.distanceM - a.distanceM, ratio: (b.distanceM - a.distanceM) / a.distanceM };
}

/**
 * Records personnels : meilleurs efforts (sorties complètes de course ou trail seulement),
 * plus longue sortie et plus longue durée. Chaque record renvoie à la sortie source.
 */
export function records(toutes) {
  const activites = comptees(toutes);
  const eligibles = activites.filter((a) => a.complet && sport(a.sport)?.records);
  const efforts = DISTANCES_EFFORTS.map((d) => {
    let best = null;
    for (const a of eligibles) {
      const ms = a.efforts?.[d];
      if (Number.isFinite(ms) && (!best || ms < best.dureeMs)) best = { dureeMs: ms, activite: a };
    }
    return { distanceM: d, libelle: LIBELLES_EFFORTS[d], ...(best ? { dureeMs: best.dureeMs, activiteId: best.activite.id, titre: best.activite.titre, jour: best.activite.jour } : {}) };
  }).filter((e) => e.dureeMs);
  const avecDistance = activites.filter((a) => a.complet && Number.isFinite(a.distanceM));
  const plusLongue = avecDistance.reduce((b, a) => (!b || a.distanceM > b.distanceM ? a : b), null);
  const plusDuree = activites.filter((a) => a.complet).reduce((b, a) => (!b || a.dureeMs > b.dureeMs ? a : b), null);
  return { efforts, plusLongue, plusDuree };
}

/** Totaux depuis le début, et série de semaines consécutives avec au moins une sortie. */
export function totaux(toutes, aujourdhui) {
  const activites = comptees(toutes);
  const mesurees = activites.filter((a) => Number.isFinite(a.distanceM));
  let serie = 0;
  let lundi = lundiDe(aujourdhui);
  const semaines = new Set(activites.map((a) => lundiDe(a.jour)));
  if (!semaines.has(lundi)) lundi = ajouterJours(lundi, -7);
  while (semaines.has(lundi)) { serie++; lundi = ajouterJours(lundi, -7); }
  const premiere = activites.reduce((m, a) => (!m || a.jour < m ? a.jour : m), null);
  return {
    nb: activites.length,
    distanceM: mesurees.length ? mesurees.reduce((s, a) => s + a.distanceM, 0) : null,
    dureeMs: activites.reduce((s, a) => s + (a.dureeMs || 0), 0),
    serieSemaines: serie,
    depuisJours: premiere ? joursEntre(premiere, aujourdhui) : null,
  };
}
