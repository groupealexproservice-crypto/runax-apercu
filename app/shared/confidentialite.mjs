// Protection du départ et de l'arrivée d'une sortie.
// Les autres membres ne reçoivent jamais les points situés à moins de `rayonM`
// du point de départ ou du point d'arrivée. Le propriétaire voit tout.

import { distanceM, reduire } from './geo.mjs';

export const RAYONS_MASQUAGE = [0, 200, 500, 1000];
export const RAYON_PAR_DEFAUT = 200;

export function rayonValide(r) {
  return RAYONS_MASQUAGE.includes(Number(r));
}

const R_TERRE = 6371008.8, RAD = Math.PI / 180;

/** Quatre nombres dans [0, 1) tirés d'une graine hexadécimale (32 caractères). */
function tirages(graine) {
  const h = String(graine || '').replace(/[^0-9a-f]/gi, '').padEnd(32, '0');
  return [0, 8, 16, 24].map((i) => parseInt(h.slice(i, i + 8), 16) / 2 ** 32);
}

function decaler(p, distance, angle) {
  return {
    lat: p.lat + (distance * Math.cos(angle)) / (R_TERRE * RAD),
    lon: p.lon + (distance * Math.sin(angle)) / (R_TERRE * RAD * Math.cos(p.lat * RAD)),
  };
}

/**
 * Zones masquées autour du départ et de l'arrivée. Sans graine : cercles centrés sur le vrai point.
 * Avec graine (propre à chaque sortie, gardée sur le serveur) : centre décalé au hasard d'au plus
 * la moitié du rayon et rayon agrandi d'autant ; le vrai point reste toujours couvert, mais le bord
 * de la zone ne permet plus de retrouver le domicile par géométrie (centre du cercle).
 */
export function zonesMasquees(depart, arrivee, rayonM, graine) {
  if (!graine) return [{ centre: depart, rayon: rayonM }, { centre: arrivee, rayon: rayonM }];
  const [a, b, c, d] = tirages(graine);
  const d1 = (rayonM / 2) * Math.sqrt(a), d2 = (rayonM / 2) * Math.sqrt(c);
  return [
    { centre: decaler(depart, d1, 2 * Math.PI * b), rayon: rayonM + d1 },
    { centre: decaler(arrivee, d2, 2 * Math.PI * d), rayon: rayonM + d2 },
  ];
}

/** Segments sans les points proches du départ et de l'arrivée. */
export function masquer(segments, rayonM, graine = null) {
  const pleins = segments.filter((s) => s.length);
  if (!pleins.length || !rayonM) return pleins.map((s) => s.slice());
  const depart = pleins[0][0];
  const der = pleins[pleins.length - 1];
  const arrivee = der[der.length - 1];
  const zones = zonesMasquees(depart, arrivee, rayonM, graine);
  const out = [];
  for (const seg of pleins) {
    let courant = [];
    for (const p of seg) {
      if (zones.every((z) => distanceM(p, z.centre) > z.rayon)) courant.push(p);
      else if (courant.length) { out.push(courant); courant = []; }
    }
    if (courant.length) out.push(courant);
  }
  return out;
}

/** Version d'un tracé masqué destinée aux autres membres : coordonnées arrondies (≈ 1 m), sans précision GPS. */
export function pourTiers(segments) {
  return segments.map((seg) => seg.map((p) => {
    const q = { t: p.t, lat: Math.round(p.lat * 1e5) / 1e5, lon: Math.round(p.lon * 1e5) / 1e5 };
    if (Number.isFinite(p.alt)) q.alt = p.alt;
    return q;
  }));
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
