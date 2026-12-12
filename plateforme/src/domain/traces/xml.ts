/**
 * Lecture GPX et TCX sans DOM : les deux formats sont des listes plates de points.
 * Les expressions tolèrent les préfixes d'espace de noms et l'ordre des attributs.
 */
import { ErreurTrace, type PointTrace } from './types';

const nombre = (v: string | undefined): number | undefined => {
  if (v === undefined) return undefined;
  const n = Number(v.trim());
  return Number.isFinite(n) ? n : undefined;
};
const instant = (v: string | undefined): number | undefined => {
  if (v === undefined) return undefined;
  const t = Date.parse(v.trim());
  return Number.isFinite(t) ? t : undefined;
};
const balise = (bloc: string, nom: string): string | undefined =>
  new RegExp(`<(?:[\\w-]+:)?${nom}\\b[^>]*>([^<]*)</(?:[\\w-]+:)?${nom}>`).exec(bloc)?.[1];
const attribut = (ouverture: string, nom: string): string | undefined =>
  new RegExp(`\\b${nom}\\s*=\\s*["']([^"']*)["']`).exec(ouverture)?.[1];

export function lireGpx(texte: string): PointTrace[] {
  if (!/<(?:[\w-]+:)?gpx\b/.test(texte))
    throw new ErreurTrace("Ce fichier n'est pas un GPX valide.");
  const points: PointTrace[] = [];
  const motif = /<(?:[\w-]+:)?trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w-]+:)?trkpt>)/g;
  for (const m of texte.matchAll(motif)) {
    const attrs = m[1] ?? '';
    const corps = m[2] ?? '';
    const lat = nombre(attribut(attrs, 'lat'));
    const lon = nombre(attribut(attrs, 'lon'));
    if (lat === undefined || lon === undefined) continue;
    points.push({ lat, lon, ele: nombre(balise(corps, 'ele')), t: instant(balise(corps, 'time')) });
  }
  return points;
}

export function lireTcx(texte: string): PointTrace[] {
  if (!/<(?:[\w-]+:)?TrainingCenterDatabase\b/.test(texte)) {
    throw new ErreurTrace("Ce fichier n'est pas un TCX valide.");
  }
  const points: PointTrace[] = [];
  const motif = /<(?:[\w-]+:)?Trackpoint\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?Trackpoint>/g;
  for (const m of texte.matchAll(motif)) {
    const corps = m[1] ?? '';
    const point: PointTrace = {
      lat: nombre(balise(corps, 'LatitudeDegrees')),
      lon: nombre(balise(corps, 'LongitudeDegrees')),
      ele: nombre(balise(corps, 'AltitudeMeters')),
      t: instant(balise(corps, 'Time')),
      dist: nombre(balise(corps, 'DistanceMeters')),
    };
    if (point.t !== undefined || point.lat !== undefined || point.dist !== undefined)
      points.push(point);
  }
  return points;
}
