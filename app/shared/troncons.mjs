// Segments (« tronçons » dans le code, pour ne pas confondre avec les segments GPS d'une trace) :
// une portion de parcours tirée d'une sortie, retrouvée ensuite dans les sorties qui l'empruntent
// en entier, dans le bon sens. Le temps est le temps écoulé entre le départ et l'arrivée du tronçon.

import { distanceM } from './geo.mjs';

export const DISTANCE_MIN_M = 200;
export const DISTANCE_MAX_M = 50000;
const RAYON_BORNE_M = 25;   // tolérance au départ et à l'arrivée
const RAYON_TRACE_M = 35;   // tolérance le long du tronçon
const PAS_CONTROLE_M = 50;  // un point de contrôle tous les 50 m
const PART_MIN = 0.9;       // 90 % des points de contrôle doivent être suivis
const LACUNE_MAX_MS = 20000; // une coupure de signal plus longue invalide le passage

/** Points d'une trace mis bout à bout, avec la distance cumulée. Les coupures sont repérées. */
export function aplatir(segments) {
  const pts = [];
  let cumul = 0;
  for (const seg of segments || []) {
    seg.forEach((p, i) => {
      const prec = pts[pts.length - 1];
      if (prec && i > 0) cumul += distanceM(prec, p);
      pts.push({ t: p.t, lat: p.lat, lon: p.lon, d: cumul, coupure: i === 0 && pts.length > 0 });
    });
  }
  return pts;
}

/** Simplifie une polyligne en gardant un point tous les `pas` mètres environ (et les extrémités). */
export function simplifier(points, pas = 15) {
  if (points.length < 3) return points.map((p) => ({ lat: p.lat, lon: p.lon }));
  const out = [points[0]];
  for (const p of points.slice(1, -1)) if (distanceM(out[out.length - 1], p) >= pas) out.push(p);
  out.push(points[points.length - 1]);
  return out.map((p) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) }));
}

const longueur = (pts) => pts.reduce((s, p, i) => (i ? s + distanceM(pts[i - 1], p) : 0), 0);

/** Crée un tronçon à partir des points d'une sortie, entre deux distances (m) depuis le départ. */
export function creerTroncon(segments, debutM, finM) {
  const pts = aplatir(segments);
  if (pts.length < 2) throw Object.assign(new Error('Cette sortie n’a pas de tracé GPS.'), { code: 'sans_trace' });
  const a = Math.max(0, Math.min(debutM, finM)), b = Math.min(pts[pts.length - 1].d, Math.max(debutM, finM));
  const choisis = pts.filter((p) => p.d >= a && p.d <= b);
  if (choisis.some((p) => p.coupure)) throw Object.assign(new Error('Le signal GPS a été perdu sur cette portion : choisis-en une autre.'), { code: 'coupure' });
  const points = simplifier(choisis);
  const distance = Math.round(longueur(points));
  if (distance < DISTANCE_MIN_M || distance > DISTANCE_MAX_M) throw Object.assign(new Error(`Un segment fait entre ${DISTANCE_MIN_M} m et ${DISTANCE_MAX_M / 1000} km.`), { code: 'longueur' });
  const lats = points.map((p) => p.lat), lons = points.map((p) => p.lon);
  return { points, distanceM: distance, depart: points[0], arrivee: points[points.length - 1],
    emprise: { s: Math.min(...lats), n: Math.max(...lats), o: Math.min(...lons), e: Math.max(...lons) } };
}

/** Points de contrôle tous les PAS_CONTROLE_M le long du tronçon (extrémités exclues). */
function controles(points) {
  const out = [];
  let cumul = 0, prochain = PAS_CONTROLE_M;
  for (let i = 1; i < points.length; i++) {
    const seg = distanceM(points[i - 1], points[i]);
    while (cumul + seg >= prochain) {
      const f = (prochain - cumul) / seg;
      out.push({ lat: points[i - 1].lat + (points[i].lat - points[i - 1].lat) * f, lon: points[i - 1].lon + (points[i].lon - points[i - 1].lon) * f });
      prochain += PAS_CONTROLE_M;
    }
    cumul += seg;
  }
  return out.slice(0, -1);
}

/** Les emprises se chevauchent-elles (avec une marge en degrés) ? */
export function empriseCroise(a, b, marge = 0.0005) {
  return !(a.n + marge < b.s || b.n + marge < a.s || a.e + marge < b.o || b.e + marge < a.o);
}

/**
 * Passages complets du tronçon dans une trace : [{ debut, fin, dureeMs, iDebut, iFin }], sans chevauchement.
 * Un passage commence au point le plus proche du départ, finit au point le plus proche de l'arrivée,
 * suit au moins 90 % des points de contrôle dans l'ordre, sans coupure de signal de plus de 20 s.
 */
export function trouverPassages(troncon, segments) {
  const pts = aplatir(segments);
  if (pts.length < 2) return [];
  const ctl = controles(troncon.points);
  const passages = [];
  let i = 0;
  while (i < pts.length) {
    // Départ : entrée dans la zone de départ, puis point le plus proche dans cette zone.
    if (distanceM(pts[i], troncon.depart) > RAYON_BORNE_M) { i++; continue; }
    let iD = i;
    while (i + 1 < pts.length && distanceM(pts[i + 1], troncon.depart) <= RAYON_BORNE_M) { i++; if (distanceM(pts[i], troncon.depart) < distanceM(pts[iD], troncon.depart)) iD = i; }
    // Arrivée : première zone d'arrivée atteinte après au moins 80 % de la distance du tronçon.
    let iF = -1;
    for (let j = iD + 1; j < pts.length; j++) {
      const parcouru = pts[j].d - pts[iD].d;
      if (parcouru > troncon.distanceM * 1.5 + 200) break;
      if (parcouru >= troncon.distanceM * 0.8 && distanceM(pts[j], troncon.arrivee) <= RAYON_BORNE_M) {
        iF = j;
        while (iF + 1 < pts.length && distanceM(pts[iF + 1], troncon.arrivee) < distanceM(pts[iF], troncon.arrivee)) iF++;
        break;
      }
    }
    if (iF < 0) { i = iD + 1; continue; }
    const portion = pts.slice(iD, iF + 1);
    const coupe = portion.some((p, k) => k > 0 && (p.coupure || p.t - portion[k - 1].t > LACUNE_MAX_MS));
    // Points de contrôle suivis dans l'ordre.
    let k = 0, suivis = 0;
    for (const c of ctl) {
      let trouve = false;
      for (let m = k; m < portion.length; m++) { if (distanceM(portion[m], c) <= RAYON_TRACE_M) { k = m; trouve = true; break; } }
      if (trouve) suivis++;
    }
    const part = ctl.length ? suivis / ctl.length : 1;
    if (!coupe && part >= PART_MIN) {
      passages.push({ debut: pts[iD].t, fin: pts[iF].t, dureeMs: pts[iF].t - pts[iD].t, iDebut: iD, iFin: iF });
      i = iF + 1;
    } else i = iD + 1;
  }
  return passages;
}
