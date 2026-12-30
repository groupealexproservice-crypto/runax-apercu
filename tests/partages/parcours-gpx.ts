/** Parcours GPX inventé, en ligne droite vers le nord : la distance entre deux points se connaît sans la calculer. */

/** Mètres d'un degré de latitude, sur la sphère de lib/domain/traces.ts. */
const METRES_PAR_DEGRE = (Math.PI / 180) * 6371008.8;

export interface ParcoursDeTest {
  /** Longueur mesurée le long des points, en mètres. */
  metres: number;
  /** Altitude à une distance du départ ; sans elle, aucun point n'a d'altitude. */
  altitude?: (metres: number) => number;
  pas?: number;
  /** Ce qui suit l'altitude dans chaque point. */
  suite?: string;
}

/** Points `<trkpt>`, un tous les `pas` mètres, du départ à l'arrivée comprise. */
export function pointsGpx({ metres, altitude, pas = 100, suite = '' }: ParcoursDeTest, nom = 'trkpt'): string {
  const places = Array.from({ length: Math.ceil(metres / pas) }, (_, i) => i * pas).concat(metres);
  return places
    .map((place) => {
      const ele = altitude ? `<ele>${altitude(place)}</ele>` : '';
      return `<${nom} lat="${46 + place / METRES_PAR_DEGRE}" lon="-73.5">${ele}${suite}</${nom}>`;
    })
    .join('');
}

export const enGpx = (contenu: string): string =>
  `<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">${contenu}</gpx>`;

export const gpxDeTest = (parcours: ParcoursDeTest): string =>
  enGpx(`<trk><trkseg>${pointsGpx(parcours)}</trkseg></trk>`);

/** Plat, sauf une côte régulière de `debutM` à `finM`. */
export const cote =
  (debutM: number, finM: number, monteeM: number, base = 10) =>
  (metres: number): number =>
    base + (monteeM * Math.min(Math.max(metres - debutM, 0), finM - debutM)) / (finM - debutM);
