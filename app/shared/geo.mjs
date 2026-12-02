// Calculs géographiques simples, partagés entre le serveur et le navigateur.

const R = 6371008.8; // rayon terrestre moyen, en mètres
const rad = (d) => (d * Math.PI) / 180;

/** Distance en mètres entre deux points {lat, lon} (formule de haversine). */
export function distanceM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Vrai si la valeur est une coordonnée valide. */
export function coordonneeValide(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

/** Emprise [[sud, ouest], [nord, est]] d'une liste de segments de points. */
export function emprise(segments) {
  let s = 90, o = 180, n = -90, e = -180, vu = false;
  for (const seg of segments) for (const p of seg) {
    vu = true;
    if (p.lat < s) s = p.lat; if (p.lat > n) n = p.lat;
    if (p.lon < o) o = p.lon; if (p.lon > e) e = p.lon;
  }
  return vu ? [[s, o], [n, e]] : null;
}

/**
 * Réduit une liste de points à au plus `max` points en gardant le premier et le dernier.
 * Sert aux aperçus (fil, listes) : jamais aux calculs.
 */
export function reduire(points, max) {
  if (points.length <= max) return points.slice();
  const pas = (points.length - 1) / (max - 1);
  const out = [];
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * pas)]);
  return out;
}
