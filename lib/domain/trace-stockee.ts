/**
 * Préparation d'un tracé avant écriture. Aucune latitude ni longitude n'est conservée :
 * rognage de 200 m, projection locale, simplification, puis entiers.
 */

import { distanceHaversineM, type PointTrace } from './traces';

export const ROGNAGE_M = 200;
export const DISTANCE_MIN_TRACE_M = 600;
export const POINTS_BRUTS_MAX = 100_000;
export const POINTS_TRACE_MAX = 200;
export const TRACE_LARGEUR = 1000;
export const TRACE_HAUTEUR = 600;

export interface TraceStockee {
  v: 1;
  w: 1000;
  h: 600;
  pts: [number, number][];
}

export interface PointBrut {
  lat: number;
  lon: number;
  /** Horodatage en millisecondes, seulement le temps du contrôle. Il n’est pas écrit en base. */
  t?: number;
  debutSegment?: boolean;
}

function fini(point: PointBrut): boolean {
  return (
    Number.isFinite(point.lat) && Number.isFinite(point.lon) && Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180
  );
}

function cumul(points: readonly PointBrut[]): number[] {
  const distances = [0];
  for (let i = 1; i < points.length; i += 1) {
    const precedent = points[i - 1];
    const courant = points[i];
    if (!precedent || !courant) continue;
    const pas = courant.debutSegment ? 0 : distanceHaversineM(precedent, courant);
    distances.push((distances[i - 1] ?? 0) + pas);
  }
  return distances;
}

/** Points restants après le rognage. Null si la trace est trop courte ou trop pauvre. */
export function pointsApresRognage(points: readonly PointBrut[]): PointBrut[] | null {
  if (points.length > POINTS_BRUTS_MAX) return null;
  const propres = points.filter(fini);
  if (propres.length < 2) return null;
  const distances = cumul(propres);
  const total = distances[distances.length - 1] ?? 0;
  if (total <= DISTANCE_MIN_TRACE_M) return null;
  const depart = propres[0];
  const arrivee = propres[propres.length - 1];
  if (!depart || !arrivee) return null;
  const gardes = propres.filter((point, index) => {
    const depuisDebut = distances[index] ?? 0;
    const depuisFin = total - depuisDebut;
    if (depuisDebut < ROGNAGE_M || depuisFin < ROGNAGE_M) return false;
    if (distanceHaversineM(depart, point) < ROGNAGE_M) return false;
    if (distanceHaversineM(arrivee, point) < ROGNAGE_M) return false;
    return true;
  });
  return gardes.length >= 2 ? gardes : null;
}

function projeter(points: readonly PointBrut[]): { x: number; y: number }[] {
  const latMoyenne = points.reduce((somme, point) => somme + point.lat, 0) / points.length;
  const echelle = Math.cos((latMoyenne * Math.PI) / 180);
  return points.map((point) => ({ x: point.lon * echelle, y: point.lat }));
}

function distanceSegment(
  point: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const longueur = dx * dx + dy * dy;
  if (longueur === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / longueur));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

/** Plafond du jeu de travail avant Douglas-Peucker. Le dessin stocké reste limité à 200 points. */
const POINTS_TRAVAIL_MAX = 2_000;

function bornerTravail(points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  if (points.length <= POINTS_TRAVAIL_MAX) return [...points];
  const dernierIndex = points.length - 1;
  const reduits: { x: number; y: number }[] = [];
  let precedent = -1;
  for (let i = 0; i < POINTS_TRAVAIL_MAX; i += 1) {
    const index =
      i === POINTS_TRAVAIL_MAX - 1 ? dernierIndex : Math.round((i * dernierIndex) / (POINTS_TRAVAIL_MAX - 1));
    if (index === precedent) continue;
    const point = points[index];
    if (!point) continue;
    reduits.push(point);
    precedent = index;
  }
  return reduits;
}

/** Douglas-Peucker itératif : la pile remplace la récursion, bornée par le nombre de points. */
function douglasPeucker(points: readonly { x: number; y: number }[], epsilon: number): { x: number; y: number }[] {
  if (points.length <= 2) return [...points];
  const garder = new Uint8Array(points.length);
  garder[0] = 1;
  garder[points.length - 1] = 1;
  const pile: [number, number][] = [[0, points.length - 1]];
  while (pile.length > 0) {
    const segment = pile.pop();
    if (!segment) continue;
    const [debut, fin] = segment;
    const premier = points[debut];
    const dernier = points[fin];
    if (!premier || !dernier || fin <= debut + 1) continue;
    let index = debut;
    let max = 0;
    for (let i = debut + 1; i < fin; i += 1) {
      const point = points[i];
      if (!point) continue;
      const distance = distanceSegment(point, premier, dernier);
      if (distance > max) {
        max = distance;
        index = i;
      }
    }
    if (max > epsilon) {
      garder[index] = 1;
      pile.push([debut, index], [index, fin]);
    }
  }
  return points.filter((_, index) => garder[index] === 1);
}

function simplifier(points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  const travail = bornerTravail(points);
  if (travail.length <= POINTS_TRACE_MAX) return travail;
  let epsilon = 1e-7;
  let courant = douglasPeucker(travail, epsilon);
  while (courant.length > POINTS_TRACE_MAX && epsilon < 1) {
    epsilon *= 2;
    courant = douglasPeucker(travail, epsilon);
  }
  if (courant.length <= POINTS_TRACE_MAX) return courant;
  const pas = Math.ceil(courant.length / POINTS_TRACE_MAX);
  const reduits = courant.filter((_, index) => index % pas === 0);
  const dernier = courant[courant.length - 1];
  if (dernier && reduits[reduits.length - 1] !== dernier) reduits.push(dernier);
  return reduits.slice(0, POINTS_TRACE_MAX);
}

function normaliser(points: readonly { x: number; y: number }[]): [number, number][] {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const etendue = Math.max(maxX - minX, maxY - minY) || 1;
  return points.map((point) => {
    const x = Math.round(((point.x - minX) / etendue) * TRACE_LARGEUR);
    const y = Math.round((1 - (point.y - minY) / etendue) * TRACE_HAUTEUR);
    return [Math.max(0, Math.min(TRACE_LARGEUR, x)), Math.max(0, Math.min(TRACE_HAUTEUR, y))] as [number, number];
  });
}

/** Tracé stockable, ou null si le rognage ne laisse pas de dessin publiable. */
export function preparerTrace(points: readonly PointTrace[] | readonly PointBrut[]): TraceStockee | null {
  const restants = pointsApresRognage(points);
  if (!restants) return null;
  const projetes = simplifier(projeter(restants));
  if (projetes.length < 2) return null;
  return { v: 1, w: 1000, h: 600, pts: normaliser(projetes) };
}

export function lireTraceStockee(valeur: unknown): TraceStockee | null {
  if (!valeur || typeof valeur !== 'object' || Array.isArray(valeur)) return null;
  const brut = valeur as { v?: unknown; w?: unknown; h?: unknown; pts?: unknown };
  if (brut.v !== 1 || brut.w !== 1000 || brut.h !== 600 || !Array.isArray(brut.pts)) return null;
  if (brut.pts.length < 2 || brut.pts.length > POINTS_TRACE_MAX) return null;
  const pts: [number, number][] = [];
  for (const point of brut.pts) {
    if (!Array.isArray(point) || point.length !== 2) return null;
    const x = point[0];
    const y = point[1];
    if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
    if (x < 0 || x > 1000 || y < 0 || y > 600) return null;
    pts.push([x, y]);
  }
  return { v: 1, w: 1000, h: 600, pts };
}

export function cheminSvg(trace: TraceStockee): string | null {
  if (trace.pts.length < 2) return null;
  return trace.pts
    .map((point, index) => {
      const x = point[0];
      const y = point[1];
      if (!Number.isFinite(x) || !Number.isFinite(y)) return '';
      return `${index === 0 ? 'M' : 'L'}${x} ${y}`;
    })
    .filter(Boolean)
    .join(' ');
}

/** Lit des points envoyés par le formulaire. Rejette toute forme inattendue. */
export function lirePointsBruts(brut: string): PointBrut[] | null {
  if (brut.length > 10 * 1024 * 1024) return null;
  let valeur: unknown;
  try {
    valeur = JSON.parse(brut) as unknown;
  } catch {
    return null;
  }
  if (!Array.isArray(valeur) || valeur.length < 2 || valeur.length > POINTS_BRUTS_MAX) return null;
  const points: PointBrut[] = [];
  for (const item of valeur) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const lat = (item as { lat?: unknown }).lat;
    const lon = (item as { lon?: unknown }).lon;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !fini({ lat, lon })) return null;
    const brutT = (item as { t?: unknown }).t;
    const debut = (item as { debutSegment?: unknown }).debutSegment;
    if (brutT !== undefined && (typeof brutT !== 'number' || !Number.isFinite(brutT))) return null;
    if (debut !== undefined && debut !== true) return null;
    points.push({
      lat,
      lon,
      ...(typeof brutT === 'number' ? { t: brutT } : {}),
      ...(debut === true ? { debutSegment: true } : {}),
    });
  }
  let precedent: PointBrut | undefined;
  let dernierT: number | undefined;
  let metresDepuis = 0;
  let segmentCoupe = false;
  for (const point of points) {
    if (precedent && !point.debutSegment) metresDepuis += distanceHaversineM(precedent, point);
    if (point.debutSegment) {
      segmentCoupe = true;
      metresDepuis = 0;
    }
    if (point.t !== undefined) {
      if (dernierT !== undefined && point.t <= dernierT) return null;
      if (dernierT !== undefined && !segmentCoupe) {
        const secondes = (point.t - dernierT) / 1000;
        if (secondes <= 0 || (metresDepuis / secondes) * 3.6 > 100) return null;
      }
      dernierT = point.t;
      metresDepuis = 0;
      segmentCoupe = false;
    }
    precedent = point;
  }
  return points;
}
