// Suivre un parcours enregistré (Cartes et parcours) pendant une sortie :
// distance faite et restante sur le tracé, écart au tracé, alerte quand on s'en éloigne.
// Pur et déterministe. Le tracé d'un parcours dessiné relie les points en ligne droite :
// l'écart est mesuré par rapport à ce tracé, pas aux rues.

import { distanceM } from './geo.mjs';

export const SEUIL_HORS_M = 40; // au-delà (plus la précision du GPS, 20 m au plus) : hors parcours…
export const CONFIRMATION_S = 15; // … si l'écart dure au moins 15 s
export const RETOUR_M = 25; // de retour en deçà de 25 m (plus la précision, 15 m au plus)
export const ARRIVEE_M = 40;
const FENETRE_ARRIERE_M = 150, FENETRE_AVANT_M = 2000, PENALITE_M = 60;

const K = (6371008.8 * Math.PI) / 180;

/** Parcours {id, nom, segments} → points avec distance cumulée (au plus `maxPoints`). */
export function preparerParcours(p, { maxPoints = 4000 } = {}) {
  const bruts = [];
  for (const s of p.segments || []) for (const q of s) {
    const pt = { lat: Number(q.lat ?? q[0]), lon: Number(q.lon ?? q[1]) };
    if (Number.isFinite(pt.lat) && Number.isFinite(pt.lon)) bruts.push(pt);
  }
  if (bruts.length < 2) throw Object.assign(new Error('Parcours sans tracé utilisable.'), { code: 'parcours_invalide' });
  let total = 0;
  for (let i = 1; i < bruts.length; i++) total += distanceM(bruts[i - 1], bruts[i]);
  // Allègement par distance (et non par indice) : aucun virage n'est coupé de plus d'un pas.
  const pas = bruts.length > maxPoints ? total / (maxPoints - 1) : 0;
  const points = [{ ...bruts[0], d: 0 }];
  let d = 0, depuis = 0;
  for (let i = 1; i < bruts.length; i++) {
    const seg = distanceM(bruts[i - 1], bruts[i]);
    d += seg; depuis += seg;
    if (seg === 0) continue;
    if (depuis >= pas || i === bruts.length - 1) { points.push({ ...bruts[i], d: Math.round(d * 10) / 10 }); depuis = 0; }
  }
  return { id: p.id || null, nom: p.nom || 'Parcours', longueurM: Math.round(d), points };
}

/**
 * Point du tracé le plus proche de `pos`. Avec une progression connue, les passages proches
 * de celle-ci sont préférés (un aller-retour par la même rue ne fait pas sauter la progression).
 * Renvoie { ecartM, progresM }.
 */
export function projeter(parcours, pos, progres = null) {
  const pts = parcours.points;
  const c = Math.cos((pos.lat * Math.PI) / 180);
  const xy = (p) => [(p.lon - pos.lon) * c * K, (p.lat - pos.lat) * K];
  let meilleur = null;
  let [ax, ay] = xy(pts[0]);
  for (let i = 1; i < pts.length; i++) {
    const [bx, by] = xy(pts[i]);
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    const ecart = Math.hypot(ax + t * dx, ay + t * dy);
    const prog = pts[i - 1].d + t * (pts[i].d - pts[i - 1].d);
    let score = ecart;
    if (progres == null) score += prog * 1e-4;
    else {
      if (prog < progres - FENETRE_ARRIERE_M || prog > progres + FENETRE_AVANT_M) score += PENALITE_M;
      score += Math.abs(prog - progres) * 2e-3;
    }
    if (!meilleur || score < meilleur.score) meilleur = { score, ecartM: ecart, progresM: prog };
    ax = bx; ay = by;
  }
  return { ecartM: Math.round(meilleur.ecartM), progresM: Math.round(meilleur.progresM) };
}

export function creerSuivi() {
  return { rejoint: false, progresM: 0, ecartM: null, departM: null, hors: false, horsDepuis: null, arrive: false };
}

/**
 * Avance le suivi avec une position {t, lat, lon, acc}. Renvoie les événements :
 * 'rejoint' (premier passage sur le tracé), 'hors' (écart soutenu), 'retour', 'arrivee'.
 */
export function avancerSuivi(s, parcours, pos) {
  const ev = [];
  if (!pos || !Number.isFinite(pos.lat)) return ev;
  const acc = Number.isFinite(pos.acc) ? pos.acc : 0;
  const p = projeter(parcours, pos, s.rejoint ? s.progresM : null);
  const tolerance = SEUIL_HORS_M + Math.min(acc, 20);
  s.ecartM = p.ecartM;
  s.departM = Math.round(distanceM(pos, parcours.points[0]));
  if (!s.rejoint) {
    if (p.ecartM <= tolerance) { s.rejoint = true; s.progresM = p.progresM; ev.push('rejoint'); }
    return ev;
  }
  const retour = RETOUR_M + Math.min(acc, 15);
  if (p.ecartM <= (s.hors ? retour : tolerance)) {
    if (s.hors) ev.push('retour');
    s.hors = false; s.horsDepuis = null;
    if (p.progresM >= s.progresM - FENETRE_ARRIERE_M) s.progresM = p.progresM;
  } else if (p.ecartM > tolerance) {
    if (s.horsDepuis == null) s.horsDepuis = pos.t;
    if (!s.hors && pos.t - s.horsDepuis >= CONFIRMATION_S * 1000) { s.hors = true; ev.push('hors'); }
  }
  const fin = parcours.points[parcours.points.length - 1];
  if (!s.arrive && !s.hors && s.progresM >= parcours.longueurM - ARRIVEE_M && distanceM(pos, fin) <= ARRIVEE_M + Math.min(acc, 20)) {
    s.arrive = true; ev.push('arrivee');
  }
  return ev;
}

/** État affiché : progression, reste, écart. */
export function etatSuivi(s, parcours) {
  if (!s || !parcours) return null;
  return {
    nom: parcours.nom, longueurM: parcours.longueurM,
    rejoint: s.rejoint, departM: s.departM, ecartM: s.ecartM, hors: s.hors, arrive: s.arrive,
    progresM: s.rejoint ? s.progresM : 0,
    resteM: Math.max(0, parcours.longueurM - (s.rejoint ? s.progresM : 0)),
  };
}
