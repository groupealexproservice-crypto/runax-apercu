// Protection du départ et de l'arrivée d'une sortie.
// Les autres membres ne reçoivent jamais les points situés à moins de `rayonM`
// du point de départ ou du point d'arrivée. Le propriétaire voit tout.

import { distanceM, reduire } from './geo.mjs';

export const RAYONS_MASQUAGE = [0, 200, 500, 1000];
export const RAYON_PAR_DEFAUT = 200;

export function rayonValide(r) {
  return RAYONS_MASQUAGE.includes(Number(r));
}

/** Segments sans les points proches du départ et de l'arrivée. */
export function masquer(segments, rayonM) {
  const pleins = segments.filter((s) => s.length);
  if (!pleins.length || !rayonM) return pleins.map((s) => s.slice());
  const depart = pleins[0][0];
  const der = pleins[pleins.length - 1];
  const arrivee = der[der.length - 1];
  const out = [];
  for (const seg of pleins) {
    let courant = [];
    for (const p of seg) {
      if (distanceM(p, depart) > rayonM && distanceM(p, arrivee) > rayonM) courant.push(p);
      else if (courant.length) { out.push(courant); courant = []; }
    }
    if (courant.length) out.push(courant);
  }
  return out;
}

/** Aperçu léger d'un tracé (coordonnées arrondies à 5 décimales, au plus `max` points au total). */
export function apercu(segments, max = 120) {
  const total = segments.reduce((s, x) => s + x.length, 0);
  if (!total) return [];
  return segments.map((seg) => {
    const part = Math.max(2, Math.round((seg.length / total) * max));
    return reduire(seg, part).map((p) => [Math.round(p.lat * 1e5) / 1e5, Math.round(p.lon * 1e5) / 1e5]);
  });
}
