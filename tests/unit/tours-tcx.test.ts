import { describe, expect, it } from 'vitest';
import { chiffresImport } from '@/lib/domain/confidentialite-gps';
import { parserTcx, resumer } from '@/lib/domain/traces';

/** Dix kilomètres à 3 m/s, un point toutes les 4 s : 1 % de montée, puis autant de descente. */
interface Point {
  s: number;
  m: number;
}
const COURSE: Point[] = Array.from({ length: 834 }, (_, i) => ({ s: i * 4, m: i * 12 }));
const trackpoint = ({ s, m }: Point, avecHeure: boolean) => {
  const heure = avecHeure ? `<Time>${new Date(Date.UTC(2026, 4, 1, 12, 0, s)).toISOString()}</Time>` : '';
  const longitude = (m / 111_194.93).toFixed(7);
  const altitude = (m <= 5000 ? m / 100 : 100 - m / 100).toFixed(1);
  return `<Trackpoint>${heure}<Position><LatitudeDegrees>0</LatitudeDegrees><LongitudeDegrees>${longitude}</LongitudeDegrees></Position><AltitudeMeters>${altitude}</AltitudeMeters></Trackpoint>`;
};
const tour = (points: Point[], avecHeure = true) =>
  `<Lap><Track>${points.map((p) => trackpoint(p, avecHeure)).join('')}</Track></Lap>`;
const fichier = (tours: string[]) =>
  `<TrainingCenterDatabase><Activities><Activity Sport="Running">${tours.join('')}</Activity></Activities></TrainingCenterDatabase>`;
/** La même course, un tour par kilomètre. */
const parKilometre = (points: Point[]) =>
  Array.from({ length: 10 }, (_, k) => points.filter(({ m }) => Math.min(9, Math.floor(m / 1000)) === k));
const ruptures = (xml: string) => parserTcx(xml).filter((p) => p.debutSegment).length;

describe('tours d’un fichier TCX', () => {
  it('un tour par kilomètre ou un seul tour : mêmes distance, dénivelé et temps de passage', () => {
    const unTour = parserTcx(fichier([tour(COURSE)]));
    const dixTours = parserTcx(fichier(parKilometre(COURSE).map((points) => tour(points))));
    expect(resumer(unTour)).toMatchObject({ distanceM: 9996, dPlusM: 48 });
    expect(resumer(dixTours)).toEqual(resumer(unTour));
    const chiffres = (points: typeof unTour, positions: boolean) =>
      chiffresImport({ points, distanceTotaleM: null, dureeTotaleS: null }, positions);
    for (const positions of [true, false]) {
      expect(chiffres(dixTours, positions), `positions : ${positions}`).toEqual(chiffres(unTour, positions));
    }
  });

  it('une attente plus longue que le rythme du fichier reste une rupture', () => {
    const [premier = [], second = []] = parKilometre(COURSE);
    const apresPause = second.map(({ s, m }) => ({ s: s + 300, m: m + 2000 }));
    expect(ruptures(fichier([tour(premier), tour(second)]))).toBe(0);
    expect(ruptures(fichier([tour(premier), tour(apresPause)]))).toBe(1);
  });

  it('sans heure, rien ne dit qu’un tour continue le précédent', () => {
    const tours = parKilometre(COURSE).slice(0, 3);
    expect(ruptures(fichier(tours.map((points) => tour(points, false))))).toBe(2);
  });

  it('deux pistes d’un même tour, ou deux activités, restent séparées même si elles se suivent', () => {
    const [premier = [], second = []] = parKilometre(COURSE);
    const pistes = tour(premier).replace('</Lap>', '') + tour(second).replace('<Lap>', '');
    expect(ruptures(fichier([pistes]))).toBe(1);
    const activites = fichier([`${tour(premier)}</Activity><Activity Sport="Running">${tour(second)}`]);
    expect(ruptures(activites)).toBe(1);
  });
});
