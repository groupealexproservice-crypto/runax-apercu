// Matériel (chaussures surtout) et objectif de volume personnel : calculs partagés téléphone / serveur.
// Le kilométrage d'un matériel = distance déjà faite avant RUNAX (déclarée) + sorties réellement enregistrées.

import { lundiDe, ajouterJours, premierDuMois, ajouterMois, joursEntre } from './dates.mjs';
import { comptees } from './stats.mjs';

export const TYPES_MATERIEL = [
  { id: 'chaussures', libelle: 'Chaussures', limiteDefautM: 700000 },
  { id: 'velo', libelle: 'Vélo', limiteDefautM: null },
  { id: 'autre', libelle: 'Autre équipement', limiteDefautM: null },
];
/** Repère courant pour des chaussures de course : 500 à 800 km selon le modèle, le poids et la foulée. */
export const REPERE_CHAUSSURES = 'Repère courant : 500 à 800 km selon la chaussure, le terrain et le coureur. À ajuster ; l’usure visible et les sensations comptent autant que les kilomètres.';

/** Niveau d'usure par rapport à la limite fixée par la personne : 0 sous 80 %, 1 à partir de 80 %, 2 à 100 %. */
export function niveauUsure(distanceM, limiteM) {
  if (!Number.isFinite(limiteM) || limiteM <= 0) return { niveau: 0, ratio: null };
  const ratio = distanceM / limiteM;
  return { niveau: ratio >= 1 ? 2 : ratio >= 0.8 ? 1 : 0, ratio };
}

export const PERIODES_VOLUME = [
  { id: 'semaine', libelle: 'par semaine', maxM: 500000 },
  { id: 'mois', libelle: 'par mois', maxM: 2000000 },
  { id: 'annee', libelle: 'par année', maxM: 20000000 },
];
const COURSE = new Set(['course', 'trail', 'piste']);

/** Valide un objectif de volume reçu du téléphone ; null pour le retirer. */
export function validerObjectifVolume(o) {
  if (!o || typeof o !== 'object') return null;
  const p = PERIODES_VOLUME.find((x) => x.id === o.periode);
  const m = Number(o.distanceM);
  if (!p || !(m >= 1000 && m <= p.maxM)) return null;
  return { periode: p.id, distanceM: Math.round(m), portee: o.portee === 'tous' ? 'tous' : 'course' };
}

/** Bornes de la période en cours (AAAA-MM-JJ, fin incluse). */
export function bornesPeriode(periode, aujourdhui) {
  if (periode === 'semaine') { const d = lundiDe(aujourdhui); return { debut: d, fin: ajouterJours(d, 6) }; }
  if (periode === 'mois') { const d = premierDuMois(aujourdhui); return { debut: d, fin: ajouterJours(ajouterMois(d, 1), -1) }; }
  const d = `${aujourdhui.slice(0, 4)}-01-01`;
  return { debut: d, fin: `${aujourdhui.slice(0, 4)}-12-31` };
}

/** Avancement réel vers l'objectif : distance faite, reste, et rythme attendu à date (prorata des jours). */
export function avancementVolume(toutes, objectif, aujourdhui) {
  if (!objectif) return null;
  const { debut, fin } = bornesPeriode(objectif.periode, aujourdhui);
  const acts = comptees(toutes).filter((a) => a.jour >= debut && a.jour <= fin && Number.isFinite(a.distanceM) && (objectif.portee === 'tous' || COURSE.has(a.sport)));
  const distanceM = acts.reduce((s, a) => s + a.distanceM, 0);
  const total = joursEntre(debut, fin) + 1;
  const ecoules = joursEntre(debut, aujourdhui) + 1;
  return {
    periode: objectif.periode, portee: objectif.portee, cibleM: objectif.distanceM, debut, fin, distanceM, ratio: distanceM / objectif.distanceM,
    resteM: Math.max(0, objectif.distanceM - distanceM), joursRestants: total - ecoules,
    attenduM: objectif.distanceM * (ecoules / total), atteint: distanceM >= objectif.distanceM,
  };
}
