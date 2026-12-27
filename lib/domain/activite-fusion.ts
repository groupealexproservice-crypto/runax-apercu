/**
 * Analyse GPX portée du prototype BENEX-Fusion.
 * Les coordonnées restent dans le calcul local : cette fonction ne les écrit pas en base.
 */

import { XMLParser } from 'fast-xml-parser';
import { xmlSansEntite } from './xml';

export type PointFusion = [lat: number, lon: number, t: number];

export interface AnalyseFusion {
  km: number;
  seconds: number;
  start: number;
  splits: number[];
  points: [number, number, boolean][];
}

/** Lit un temps `m:ss` ou `h:mm:ss`. */
export function duration(texte: string): number {
  const propre = texte.trim();
  if (!/^(?:\d{1,4}:[0-5]\d|\d{1,3}:[0-5]\d:[0-5]\d)$/.test(propre))
    throw new Error('Temps attendu en m:ss ou h:mm:ss.');
  const secondes = propre.split(':').reduce((total, partie) => total * 60 + Number(partie), 0);
  if (!secondes) throw new Error('Le temps doit être positif.');
  return secondes;
}

/** Affiche une durée en minutes cumulées et secondes, comme le prototype. */
export function clock(secondes: number): string {
  const n = Math.round(secondes);
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

/** Distance en kilomètres. Rayon moyen utilisé par le prototype : 6 371 km. */
export function kmBetween(
  a: readonly [number, number, ...number[]],
  b: readonly [number, number, ...number[]],
): number {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/**
 * Distance, durée et passages au kilomètre. Les segments ne sont pas reliés entre eux.
 * Horodatages strictement croissants. Un saut de plus de 100 km/h est refusé.
 */
export function analyse(segments: readonly (readonly PointFusion[])[]): AnalyseFusion {
  let km = 0;
  let last = Number.NEGATIVE_INFINITY;
  let start: number | null = null;
  const points: [number, number, boolean][] = [];
  const splits: number[] = [];
  let boundary = 1;
  let prevTime = 0;
  for (const segment of segments) {
    let prev: PointFusion | undefined;
    for (const point of segment) {
      const [lat, lon, t] = point;
      if (!point.every(Number.isFinite) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || t <= last) {
        throw new Error('Coordonnées ou horodatages GPS invalides.');
      }
      if (start === null) {
        start = t;
        prevTime = t;
      }
      if (prev) {
        const length = kmBetween(prev, point);
        if ((length * 3600) / (t - last) > 100) throw new Error('Saut GPS excessif.');
        while (km + length >= boundary) {
          const at = last + ((t - last) * (boundary - km)) / length;
          splits.push(at - prevTime);
          prevTime = at;
          boundary++;
        }
        km += length;
      }
      points.push([lat, lon, !prev]);
      prev = point;
      last = t;
    }
  }
  if (km < 0.01 || km > 1000 || start === null || !(last > start)) throw new Error('Trace vide ou hors limites.');
  const stride = Math.ceil(points.length / 700);
  return {
    km,
    seconds: last - start,
    start,
    splits,
    points: points.filter((point, index) => point[2] || index % stride === 0 || index === points.length - 1),
  };
}

type Noeud = { [cle: string]: unknown };

const parseur = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: false,
});

function enfants(noeud: unknown, cle: string): Noeud[] {
  if (!noeud || typeof noeud !== 'object') return [];
  const valeur = (noeud as Noeud)[cle];
  if (valeur === undefined) return [];
  return (Array.isArray(valeur) ? valeur : [valeur]).filter((x): x is Noeud => typeof x === 'object' && x !== null);
}

function texte(noeud: Noeud, cle: string): string {
  const valeur = noeud[cle];
  if (typeof valeur === 'string') return valeur;
  if (typeof valeur === 'number') return String(valeur);
  if (valeur && typeof valeur === 'object' && '#text' in valeur) return String((valeur as Noeud)['#text']);
  return '';
}

/** Lit un GPX : chaque point doit avoir une heure avec fuseau. Les déclarations XML sont refusées. */
export function readGPX(xml: string): AnalyseFusion {
  if (!xmlSansEntite(xml)) throw new Error('Déclarations XML non prises en charge.');
  const doc: unknown = parseur.parse(xml);
  const segments: PointFusion[][] = [];
  for (const gpx of enfants(doc, 'gpx')) {
    for (const trk of enfants(gpx, 'trk')) {
      for (const seg of enfants(trk, 'trkseg')) {
        const segment: PointFusion[] = [];
        for (const pt of enfants(seg, 'trkpt')) {
          const lat = Number(String(pt['@_lat'] ?? '').trim());
          const lon = Number(String(pt['@_lon'] ?? '').trim());
          const time = texte(pt, 'time').trim();
          if (!/(Z|[+-]\d{2}:\d{2})$/i.test(time)) throw new Error('Chaque point doit avoir une heure avec fuseau.');
          segment.push([lat, lon, Date.parse(time) / 1000]);
        }
        segments.push(segment);
      }
    }
  }
  return analyse(segments);
}
