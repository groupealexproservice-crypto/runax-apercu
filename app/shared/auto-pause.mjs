// Pause automatique : détecte un arrêt (feu rouge, ravitaillement) et la reprise du mouvement
// à partir des positions GPS récentes. Pur et déterministe (testé sans téléphone).
// Limite assumée : sous un signal faible, le GPS « bouge » sur place ; la décision n'est prise
// qu'avec des positions assez précises et peut donc arriver en retard, ou pas du tout.

import { distanceM } from './geo.mjs';

export const REGLAGES_AUTO_PAUSE = {
  arretS: 10, // immobile pendant au moins 10 s…
  repriseS: 5, // … et reprise après 5 s de déplacement net
  precisionMax: 25, // positions plus imprécises : ignorées pour décider
  seuilArretM: [6, 12], // rayon d'immobilité (min, max) selon la précision
  seuilRepriseM: [7, 14],
};
// Marche et randonnée : plus lentes, la fenêtre d'arrêt est plus longue pour ne pas couper la marche.
const ARRET_LENT_S = 15;
const SPORTS_LENTS = ['marche', 'randonnee'];

const borne = ([a, b], v) => Math.max(a, Math.min(b, v));
function mediane(v) {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}
const precises = (fenetre, o) => fenetre.filter((p) => Number.isFinite(p.acc) && p.acc <= o.precisionMax);

/**
 * Arrêt détecté ? `fenetre` : positions récentes {t, lat, lon, acc}, dans l'ordre.
 * Renvoie l'instant où l'arrêt a commencé (ms), ou null.
 */
export function detecterArret(fenetre, maintenant, { sport = 'course', ...reglages } = {}) {
  const o = { ...REGLAGES_AUTO_PAUSE, ...reglages };
  const duree = (SPORTS_LENTS.includes(sport) ? ARRET_LENT_S : o.arretS) * 1000;
  const pts = precises(fenetre, o).filter((p) => p.t >= maintenant - duree - 3000 && p.t <= maintenant);
  if (pts.length < 3) return null;
  // Ancre : la plus ancienne position d'au moins `duree` ms ; toutes les suivantes restent proches d'elle.
  const candidates = pts.filter((p) => p.t <= maintenant - duree);
  if (!candidates.length) return null;
  const ancre = candidates[candidates.length - 1];
  const suite = pts.filter((p) => p.t >= ancre.t);
  if (suite.length < 3) return null;
  const seuil = borne(o.seuilArretM, 6 + mediane(suite.map((p) => p.acc)) / 2);
  return suite.every((p) => distanceM(ancre, p) <= seuil) ? ancre.t : null;
}

/** Reprise détectée ? Renvoie l'instant où le déplacement a commencé (ms), ou null. */
export function detecterReprise(fenetre, maintenant, reglages = {}) {
  const o = { ...REGLAGES_AUTO_PAUSE, ...reglages };
  const pts = precises(fenetre, o).filter((p) => p.t >= maintenant - o.repriseS * 1000 - 1500 && p.t <= maintenant);
  if (pts.length < 3) return null;
  const premier = pts[0], dernier = pts[pts.length - 1];
  if (dernier.t - premier.t < (o.repriseS - 1) * 1000) return null;
  const seuil = borne(o.seuilRepriseM, 7 + mediane(pts.map((p) => p.acc)) / 2);
  if (distanceM(premier, dernier) < seuil) return null;
  // Le déplacement doit s'éloigner régulièrement du premier point (pas un aller-retour de bruit GPS).
  let max = 0;
  for (const p of pts) {
    const d = distanceM(premier, p);
    if (d + 3 < max) return null;
    max = Math.max(max, d);
  }
  // Début du mouvement : en remontant le temps, tant que chaque position est plus loin de la dernière.
  let i = pts.length - 1;
  while (i > 0 && distanceM(pts[i - 1], dernier) > distanceM(pts[i], dernier) + 1) i--;
  return pts[i].t;
}

/** Garde les positions des `secondes` dernières secondes (fenêtre glissante). */
export function glisser(fenetre, p, secondes = 30) {
  const out = fenetre.filter((x) => x.t > p.t - secondes * 1000 && x.t < p.t);
  out.push({ t: p.t, lat: p.lat, lon: p.lon, acc: p.acc });
  return out;
}
