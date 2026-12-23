/**
 * Dessin du tracé d'une sortie, gardé avec elle. Il est fait dans le navigateur (import d'un fichier, suivi en direct) :
 * aucune latitude ni longitude ne part vers le serveur, ni n'est gardée. Les 200 premiers et derniers mètres (ou plus,
 * selon les réglages de la personne), les abords du départ et de l'arrivée, et les zones de confidentialité sont
 * retirés ; le reste est projeté, simplifié, puis ramené à des entiers dans un cadre de 1000 sur 600, proportions
 * gardées. Le serveur ne reçoit que ce dessin et le vérifie (lireDessin).
 */

import { masquerTrace, type ReglagesGps, type ZoneConfidentialite } from './confidentialite-gps';
import { distanceHaversineM, type PointTrace } from './traces';

/** Longueur retirée au départ et à l'arrivée, et rayon masqué autour de chacun, au moins. */
export const ROGNAGE_M = 200;
/** Une trace de cette longueur, ou plus courte, n'est pas dessinée : ce qui resterait désignerait le lieu. */
export const DISTANCE_MIN_TRACE_M = 600;
export const POINTS_TRACE_MAX = 200;
export const TRACE_LARGEUR = 1000;
export const TRACE_HAUTEUR = 600;
/** Marge autour du dessin, pour que le trait ne soit pas coupé par le bord. */
export const TRACE_MARGE = 20;
/** Parties dessinées au plus : les zones et les pauses coupent la trace. */
const TRONCONS_MAX = 20;
/** Points étudiés au plus dans chaque partie, avant la simplification. */
const POINTS_TRAVAIL_MAX = 2_000;
/** Taille maximale du dessin envoyé au serveur, en caractères : 200 points en tiennent moins de la moitié. */
const DESSIN_MAX = 5_000;

export interface TraceStockee {
  v: 1;
  w: 1000;
  h: 600;
  pts: [number, number][];
  /** Rangs des points qui ouvrent une nouvelle partie : rien n'est tracé entre deux parties. */
  coupes?: number[];
}

/** Ce qui accompagne une sortie : le dessin, ou le fait que les réglages masquent toute la trace. */
export interface DessinSortie {
  trace: TraceStockee | null;
  masquee: boolean;
}

/** Valeur envoyée à la place du dessin quand rien ne peut en être montré. */
const DESSIN_MASQUE = 'masque';

interface Point {
  x: number;
  y: number;
}

function fini(point: PointTrace): boolean {
  return (
    Number.isFinite(point.lat) && Number.isFinite(point.lon) && Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180
  );
}

function longueurM(points: readonly PointTrace[]): number {
  let metres = 0;
  points.forEach((point, i) => {
    const precedent = points[i - 1];
    if (precedent && !point.debutSegment) metres += distanceHaversineM(precedent, point);
  });
  return metres;
}

/** Départ et arrivée : un point isolé (première position fausse du GPS, par exemple) ne compte pas. */
function extremites(points: readonly PointTrace[]): [PointTrace, PointTrace] | null {
  const relies = points.filter((point, i) => {
    const suivant = points[i + 1];
    return (i > 0 && !point.debutSegment) || (suivant !== undefined && !suivant.debutSegment);
  });
  const depart = relies[0];
  const arrivee = relies[relies.length - 1];
  return depart && arrivee ? [depart, arrivee] : null;
}

function abords(point: PointTrace): ZoneConfidentialite {
  return { id: 'abords', lat: point.lat, lon: point.lon, rayonM: ROGNAGE_M, creeLe: '' };
}

/** Parties de la trace qui peuvent être dessinées. Null si la trace est trop courte ou entièrement masquée. */
export function partiesVisibles(
  points: readonly PointTrace[],
  reglages?: Pick<ReglagesGps, 'masqueDepartArriveeM' | 'zones'>,
): PointTrace[][] | null {
  const propres = points.filter(fini);
  const bouts = extremites(propres);
  if (!bouts || longueurM(propres) <= DISTANCE_MIN_TRACE_M) return null;
  const masque = reglages && reglages.masqueDepartArriveeM > ROGNAGE_M ? reglages.masqueDepartArriveeM : ROGNAGE_M;
  const { troncons } = masquerTrace(propres, {
    masqueDepartArriveeM: masque,
    zones: [...(reglages?.zones ?? []), ...bouts.map(abords)],
  });
  const visibles = troncons.filter((troncon) => troncon.length >= 2);
  if (visibles.length <= TRONCONS_MAX) return visibles.length > 0 ? visibles : null;
  const seuil = visibles.map(longueurM).sort((a, b) => b - a)[TRONCONS_MAX - 1] ?? 0;
  return visibles.filter((troncon) => longueurM(troncon) >= seuil).slice(0, TRONCONS_MAX);
}

/** Projection plane locale : assez juste à l'échelle d'une sortie. Nord en haut. */
function projeter(troncons: readonly (readonly PointTrace[])[]): Point[][] {
  const tous = troncons.flat();
  const latMoyenne = tous.reduce((somme, point) => somme + point.lat, 0) / tous.length;
  const echelle = Math.cos((latMoyenne * Math.PI) / 180);
  return troncons.map((troncon) => troncon.map((point) => ({ x: point.lon * echelle, y: -point.lat })));
}

function distanceSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const longueur = dx * dx + dy * dy;
  if (longueur === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / longueur));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

/** Points répartis régulièrement, premier et dernier compris. */
function bornerTravail(points: readonly Point[]): Point[] {
  if (points.length <= POINTS_TRAVAIL_MAX) return [...points];
  const dernier = points.length - 1;
  return Array.from({ length: POINTS_TRAVAIL_MAX }, (_, i) => Math.round((i * dernier) / (POINTS_TRAVAIL_MAX - 1)))
    .map((rang) => points[rang])
    .filter((point): point is Point => point !== undefined);
}

/** Douglas-Peucker itératif : la pile remplace la récursion, bornée par le nombre de points. */
function douglasPeucker(points: readonly Point[], epsilon: number): Point[] {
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

/** Même tolérance pour toutes les parties, doublée jusqu'à tenir dans la limite : chacune garde au moins ses bouts. */
function simplifier(troncons: readonly (readonly Point[])[]): Point[][] {
  const travail = troncons.map(bornerTravail);
  const total = (parties: readonly (readonly Point[])[]) => parties.reduce((somme, partie) => somme + partie.length, 0);
  let courant = travail;
  for (let epsilon = 1e-7; total(courant) > POINTS_TRACE_MAX; epsilon *= 2) {
    courant = travail.map((points) => douglasPeucker(points, epsilon));
  }
  return courant;
}

/** Dessin gardé avec la sortie, ou null si les règles ci-dessus n'en laissent rien. */
export function preparerTrace(
  points: readonly PointTrace[],
  reglages?: Pick<ReglagesGps, 'masqueDepartArriveeM' | 'zones'>,
): TraceStockee | null {
  const visibles = partiesVisibles(points, reglages);
  if (!visibles) return null;
  const parties = simplifier(projeter(visibles));
  const tous = parties.flat();
  const minX = Math.min(...tous.map((point) => point.x));
  const minY = Math.min(...tous.map((point) => point.y));
  const largeur = Math.max(...tous.map((point) => point.x)) - minX;
  const hauteur = Math.max(...tous.map((point) => point.y)) - minY;
  if (largeur === 0 && hauteur === 0) return null;
  // Même échelle dans les deux sens : la forme du parcours n'est pas étirée. Le dessin est centré dans le cadre.
  const echelle = Math.min((TRACE_LARGEUR - 2 * TRACE_MARGE) / largeur, (TRACE_HAUTEUR - 2 * TRACE_MARGE) / hauteur);
  const margeX = (TRACE_LARGEUR - largeur * echelle) / 2;
  const margeY = (TRACE_HAUTEUR - hauteur * echelle) / 2;
  const pts = tous.map((point): [number, number] => [
    Math.round(margeX + (point.x - minX) * echelle),
    Math.round(margeY + (point.y - minY) * echelle),
  ]);
  const coupes: number[] = [];
  parties.slice(0, -1).reduce((rang, partie) => {
    coupes.push(rang + partie.length);
    return rang + partie.length;
  }, 0);
  return { v: 1, w: TRACE_LARGEUR, h: TRACE_HAUTEUR, pts, ...(coupes.length > 0 ? { coupes } : {}) };
}

/** Relit un dessin, venu d'un formulaire ou du stockage. Null à la première forme inattendue. */
export function lireTraceStockee(valeur: unknown): TraceStockee | null {
  if (!valeur || typeof valeur !== 'object' || Array.isArray(valeur)) return null;
  const brut = valeur as { v?: unknown; w?: unknown; h?: unknown; pts?: unknown; coupes?: unknown };
  if (brut.v !== 1 || brut.w !== TRACE_LARGEUR || brut.h !== TRACE_HAUTEUR || !Array.isArray(brut.pts)) return null;
  if (brut.pts.length < 2 || brut.pts.length > POINTS_TRACE_MAX) return null;
  const pts: [number, number][] = [];
  for (const point of brut.pts as unknown[]) {
    if (!Array.isArray(point) || point.length !== 2) return null;
    const [x, y] = point as [unknown, unknown];
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isInteger(x) || !Number.isInteger(y)) return null;
    if (x < 0 || x > TRACE_LARGEUR || y < 0 || y > TRACE_HAUTEUR) return null;
    pts.push([x, y]);
  }
  if (brut.coupes === undefined) return { v: 1, w: TRACE_LARGEUR, h: TRACE_HAUTEUR, pts };
  if (!Array.isArray(brut.coupes) || brut.coupes.length === 0 || brut.coupes.length >= TRONCONS_MAX) return null;
  const coupes: number[] = [];
  for (const rang of brut.coupes as unknown[]) {
    if (typeof rang !== 'number' || !Number.isInteger(rang)) return null;
    if (rang <= (coupes[coupes.length - 1] ?? 0) || rang >= pts.length) return null;
    coupes.push(rang);
  }
  return { v: 1, w: TRACE_LARGEUR, h: TRACE_HAUTEUR, pts, coupes };
}

/** Champ « dessin » d'un formulaire : le dessin en JSON, ou « masque » quand les réglages ne laissent rien voir. */
export function ecrireDessin(
  points: readonly PointTrace[],
  reglages: Pick<ReglagesGps, 'masqueDepartArriveeM' | 'zones'>,
): string {
  const trace = preparerTrace(points, reglages);
  return trace ? JSON.stringify(trace) : DESSIN_MASQUE;
}

/** Lit le champ « dessin » d'un formulaire. Null si sa forme n'est pas celle qu'écrit ecrireDessin. */
export function lireDessin(brut: string): DessinSortie | null {
  if (brut === DESSIN_MASQUE) return { trace: null, masquee: true };
  if (brut.length > DESSIN_MAX) return null;
  let valeur: unknown;
  try {
    valeur = JSON.parse(brut);
  } catch {
    return null;
  }
  const trace = lireTraceStockee(valeur);
  return trace ? { trace, masquee: false } : null;
}

export function cheminSvg(trace: TraceStockee): string {
  const ouvertures = new Set([0, ...(trace.coupes ?? [])]);
  return trace.pts.map(([x, y], rang) => `${ouvertures.has(rang) ? 'M' : 'L'}${x} ${y}`).join(' ');
}
