/**
 * Parcours d'une course, lu dans un fichier GPX par le navigateur : sa longueur, sa montée, des tronçons coupés à des
 * kilomètres entiers et un profil d'altitude. Aucune position n'en sort. Règles et limites : docs/science/strategie-de-course.md.
 */
import { DISTANCES_COURSE } from '@/lib/domain/objectifs';
import { DISTANCE_MAX_KM } from '@/lib/domain/sorties';
import { deniveleTrace, distanceHaversineM } from '@/lib/domain/traces';
import { enfants, lireXml, texte, type Noeud } from '@/lib/domain/xml';
import { POINTS_PROFIL, TRONCONS_MAX, type Troncon } from './strategie';

/** Écart admis entre la mesure du fichier et la distance d'une course, dans les deux sens. Choix du produit. */
export const ECART_MESURE = 0.02;
/** Part des points qui doivent avoir une altitude. Choix du produit. */
const PART_ALTITUDES = 0.9;
/** Un tronçon de plus se justifie tant que les précédents laissent plus de cette part des écarts de montée. Choix du produit. */
const RESTE_ADMIS = 0.1;

export type RefusParcours = 'illisible' | 'sansTrace' | 'plusieurs' | 'altitudes' | 'court' | 'long';

/** Fichier qui ne donne aucun parcours, pour une raison que l'écran explique dans la langue de la page. */
export class ErreurParcours extends Error {
  readonly raison: RefusParcours;

  constructor(raison: RefusParcours) {
    super(`Parcours refusé : ${raison}.`);
    this.name = 'ErreurParcours';
    this.raison = raison;
  }
}

export interface ParcoursLu {
  /** Longueur mesurée dans le fichier, en mètres. */
  mesureM: number;
  /** Distance de la course : les tronçons s'y rapportent, pas à la mesure. */
  distanceM: number;
  troncons: Troncon[];
  /** Altitudes à intervalles égaux, du départ à l'arrivée. */
  profil: number[];
}

interface Point {
  lat: number;
  lon: number;
  ele?: number | undefined;
  debutSegment?: boolean;
}

const nombre = (valeur: unknown): number => (typeof valeur === 'string' && valeur.trim() !== '' ? Number(valeur) : NaN);

/** Points d'un segment. Les heures ne sont pas lues : un parcours tracé à l'avance n'en a pas, ou en a de fausses. */
function pointsDe(noeuds: readonly Noeud[]): Point[] {
  return noeuds.flatMap((noeud) => {
    const [lat, lon, ele] = [nombre(noeud['@_lat']), nombre(noeud['@_lon']), nombre(texte(noeud, 'ele'))];
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return [];
    return [{ lat, lon, ele: Number.isFinite(ele) ? ele : undefined }];
  });
}

/** Le seul parcours du fichier : sa trace, sinon sa route. */
function parcoursDuFichier(xml: string): Point[] {
  let gpx: Noeud[];
  try {
    gpx = enfants(lireXml(xml), 'gpx');
  } catch {
    throw new ErreurParcours('illisible');
  }
  if (gpx.length === 0) throw new ErreurParcours('illisible');
  const enfantsDe = (parents: readonly Noeud[], cle: string) => parents.flatMap((parent) => enfants(parent, cle));
  const traces = enfantsDe(gpx, 'trk').map((trace) =>
    enfants(trace, 'trkseg').flatMap((segment) =>
      pointsDe(enfants(segment, 'trkpt')).map((point, rang) => ({ ...point, debutSegment: rang === 0 })),
    ),
  );
  const routes = enfantsDe(gpx, 'rte').map((route) => pointsDe(enfants(route, 'rtept')));
  const parcours = [traces, routes].map((liste) => liste.filter((points) => points.length > 1));
  const [premier, ...autres] = parcours.find((liste) => liste.length > 0) ?? [];
  if (!premier) throw new ErreurParcours('sansTrace');
  if (autres.length > 0) throw new ErreurParcours('plusieurs');
  return premier;
}

/** Mètres depuis le départ, à chaque point. Entre deux segments, la distance n'est pas comptée, comme dans le journal. */
function distancesDepuisLeDepart(points: readonly Point[]): number[] {
  let total = 0;
  return points.map((point, rang) => {
    const precedent = points[rang - 1];
    if (precedent && !point.debutSegment) total += distanceHaversineM(precedent, point);
    return total;
  });
}

/** La distance écrite si le fichier la mesure à peu près, sinon une distance courante, sinon la mesure à dix mètres près. */
function distanceDeLaCourse(mesureM: number, ecriteM: number | null): number {
  const courantes = DISTANCES_COURSE.map(({ metres }): number => metres);
  const proche = [ecriteM ?? 0, ...courantes].find((metres) => Math.abs(mesureM - metres) <= ECART_MESURE * metres);
  return proche || Math.round(mesureM / 10) * 10;
}

/** Montée de chaque kilomètre de la course ; le dernier va jusqu'à l'arrivée. Leur somme est la montée du fichier. */
function kilometresDe(points: readonly Point[], depuisM: readonly number[], distanceM: number): Troncon[] {
  const echelle = depuisM.at(-1)! / distanceM;
  const kilometres: Troncon[] = [];
  let [rang, avantM] = [0, 0];
  for (let debutM = 0; debutM < distanceM; debutM += 1000) {
    const finM = Math.min(debutM + 1000, distanceM);
    // Un demi-mètre de marge : un point posé sur la borne ne passe pas au kilomètre suivant pour un arrondi.
    while (rang < points.length && (finM === distanceM || depuisM[rang]! <= finM * echelle + 0.5)) rang += 1;
    const { dPlusM } = deniveleTrace(points.slice(0, rang));
    kilometres.push({ distanceM: finM - debutM, monteeM: dPlusM - avantM });
    avantM = dPlusM;
  }
  return kilometres;
}

/**
 * Suites de kilomètres où la montée par kilomètre change le moins : de toutes les coupes possibles, celle qui laisse la plus
 * petite somme des écarts au carré. Au moins deux tronçons, et pas un de plus que ce qui décrit neuf dixièmes des écarts.
 */
function couper(kilometres: readonly Troncon[]): Troncon[] {
  const n = kilometres.length;
  const [longueurs, montees, carres] = [[0], [0], [0]] as [number[], number[], number[]];
  for (const { distanceM, monteeM } of kilometres) {
    longueurs.push(longueurs.at(-1)! + distanceM);
    montees.push(montees.at(-1)! + monteeM);
    carres.push(carres.at(-1)! + monteeM ** 2 / distanceM);
  }
  const ecart = (i: number, j: number) =>
    Math.max(0, carres[j]! - carres[i]! - (montees[j]! - montees[i]!) ** 2 / (longueurs[j]! - longueurs[i]!));
  const tout = ecart(0, n);
  let coupes = [0, Math.round(n / 2), n];
  if (tout > 1e-9) {
    let precedents = longueurs.map((_, j) => ({ reste: j === 0 ? 0 : ecart(0, j), coupes: [0, j] }));
    for (let parts = 2; parts <= Math.min(TRONCONS_MAX, n); parts += 1) {
      const suivants = precedents.map(() => ({ reste: Infinity, coupes: [] as number[] }));
      for (let j = parts; j <= n; j += 1) {
        for (let i = parts - 1; i < j; i += 1) {
          const reste = precedents[i]!.reste + ecart(i, j);
          if (reste < suivants[j]!.reste) suivants[j] = { reste, coupes: [...precedents[i]!.coupes, j] };
        }
      }
      precedents = suivants;
      coupes = suivants[n]!.coupes;
      if (suivants[n]!.reste <= RESTE_ADMIS * tout) break;
    }
  }
  return coupes.slice(1).map((fin, rang) => ({
    distanceM: longueurs[fin]! - longueurs[coupes[rang]!]!,
    monteeM: montees[fin]! - montees[coupes[rang]!]!,
  }));
}

/** Altitudes à intervalles égaux, au mètre près, lues entre les deux points voisins. */
function profilDe(points: readonly Point[], depuisM: readonly number[]): number[] {
  const releves = points.flatMap(({ ele }, i) => (ele === undefined ? [] : [{ ele, placeM: depuisM[i]! }]));
  let rang = 0;
  return Array.from({ length: POINTS_PROFIL }, (_, i) => {
    const placeM = (depuisM.at(-1)! * i) / (POINTS_PROFIL - 1);
    while (rang < releves.length - 1 && releves[rang]!.placeM < placeM) rang += 1;
    const [avant, apres] = [releves[Math.max(0, rang - 1)]!, releves[rang]!];
    const ecartM = apres.placeM - avant.placeM;
    const part = ecartM > 0 ? Math.min(1, Math.max(0, (placeM - avant.placeM) / ecartM)) : 1;
    return Math.round(avant.ele + (apres.ele - avant.ele) * part);
  });
}

/** Lit un parcours. `ecriteM` : distance déjà écrite dans le formulaire. ErreurParcours si le fichier n'en donne aucun. */
export function lireParcours(xml: string, ecriteM: number | null): ParcoursLu {
  const points = parcoursDuFichier(xml);
  const altitudes = points.flatMap(({ ele }) => ele ?? []);
  // Une altitude qui ne varie jamais n'a pas été relevée : certains outils écrivent zéro partout.
  if (altitudes.length < PART_ALTITUDES * points.length || altitudes.every((ele) => ele === altitudes[0])) {
    throw new ErreurParcours('altitudes');
  }
  const depuisM = distancesDepuisLeDepart(points);
  const mesureM = depuisM.at(-1)!;
  if (mesureM > DISTANCE_MAX_KM * 1000) throw new ErreurParcours('long');
  const distanceM = distanceDeLaCourse(mesureM, ecriteM);
  if (distanceM <= 1000) throw new ErreurParcours('court');
  const troncons = couper(kilometresDe(points, depuisM, distanceM));
  return { mesureM, distanceM, troncons, profil: profilDe(points, depuisM) };
}
