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

  it('un enregistrement irrégulier, ou un point répété au changement de tour, ne coupe pas la course', () => {
    // Certaines montres n'écrivent un point que lorsque la course change : de 1 à 7 s entre deux points.
    const pas = [1, 7, 3, 2, 5, 1];
    let s = 0;
    const irreguliere = Array.from({ length: 1200 }, (_, i) => {
      if (i > 0) s += pas[i % pas.length] ?? 1;
      return { s, m: s * 3 };
    });
    const tours = parKilometre(irreguliere).filter((points) => points.length > 0);
    expect(ruptures(fichier(tours.map((points) => tour(points))))).toBe(0);
    const repetes = tours.map((points, k) => [...(tours[k - 1]?.slice(-1) ?? []), ...points]);
    expect(ruptures(fichier(repetes.map((points) => tour(points))))).toBe(0);
    expect(resumer(parserTcx(fichier(repetes.map((points) => tour(points))))).distanceM).toBe(
      resumer(parserTcx(fichier([tour(irreguliere)]))).distanceM,
    );
  });
});

/** Cas écrits à part dans la branche `chatgpt/runax-reprise-2027` (1651440a) : quatre points, un par minute. */
describe('frontières d’un tour TCX', () => {
  const point = (i: number, s: number | null) => {
    const heure = s === null ? '' : `<Time>${new Date(s * 1000).toISOString()}</Time>`;
    return `<Trackpoint>${heure}<Position><LatitudeDegrees>0</LatitudeDegrees><LongitudeDegrees>${i / 1000}</LongitudeDegrees></Position><AltitudeMeters>${i * 10}</AltitudeMeters></Trackpoint>`;
  };
  const avant = point(0, 0) + point(1, 60);
  const apres = point(2, 120) + point(3, 180);
  const lire = (milieu: string, fin = apres) =>
    parserTcx(
      `<TrainingCenterDatabase><Activities><Activity><Lap><Track>${avant}${milieu}${fin}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`,
    );
  const nouveauTour = '</Track></Lap><Lap><Track>';

  it('deux tours réguliers donnent la même sortie qu’une seule piste', () => {
    expect(resumer(lire(nouveauTour))).toEqual(resumer(lire('')));
    expect(resumer(lire(nouveauTour))).toMatchObject({ distanceM: 334, dureeS: 180, dPlusM: 30 });
  });

  it.each([
    ['une autre activité', '</Track></Lap></Activity><Activity><Lap><Track>'],
    ['une seconde piste dans le même tour', '</Track><Track>'],
    ['une piste vide', nouveauTour + nouveauTour],
    ['un tour vide', `</Track></Lap><Lap></Lap><Lap><Track>`],
    ['une piste vide au début du tour', `${nouveauTour}</Track><Track>`],
    ['un point vide au début du tour', `${nouveauTour}<Trackpoint/>`],
    [
      'un point sans position à la fin du tour',
      `<Trackpoint><Time>1970-01-01T00:01:30Z</Time></Trackpoint>${nouveauTour}`,
    ],
  ])('%s : rien ne relie les deux morceaux', (_, milieu) => {
    expect(resumer(lire(milieu))).toMatchObject({ distanceM: 222, dPlusM: 20 });
  });

  it.each([null, 360])('sans heure, ou après une longue attente (%s) : la rupture reste', (t) => {
    const fin = point(2, t) + point(3, t === null ? null : t + 60);
    expect(resumer(lire(nouveauTour, fin))).toMatchObject({ distanceM: 222, dPlusM: 20 });
  });

  it('sans accord sur les positions, un saut entre deux tours ne change aucun chiffre', () => {
    const sans = (fin: string) =>
      chiffresImport({ points: lire(nouveauTour, fin), distanceTotaleM: null, dureeTotaleS: null }, false);
    expect(sans(apres.replaceAll('>0.00', '>1.00'))).toEqual(sans(apres));
  });

  it('aucun temps de passage ne traverse une interruption', () => {
    const r = resumer(lire('</Track><Track>', point(10, 600) + point(20, 840) + point(30, 1080)));
    expect(r.kilometres[0]).toMatchObject({ dureeS: null, allureSKm: null });
    expect(r.kilometres[1]?.dureeS).toBeCloseTo(215.8, 1);
  });
});
