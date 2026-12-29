import { expect, it } from 'vitest';
import { parserTcx, resumer } from '@/lib/domain/traces';
import { chiffresImport } from '@/lib/domain/confidentialite-gps';

const point = (i: number, s: number | null) =>
  `<Trackpoint>${s === null ? '' : '<Time>' + new Date(s * 1000).toISOString() + '</Time>'}<Position><LatitudeDegrees>0</LatitudeDegrees><LongitudeDegrees>${i / 1000}</LongitudeDegrees></Position><AltitudeMeters>${i * 10}</AltitudeMeters></Trackpoint>`;
const a = point(0, 0) + point(1, 60);
const b = point(2, 120) + point(3, 180);
const lire = (milieu: string, fin = b) =>
  parserTcx(
    `<TrainingCenterDatabase><Activities><Activity><Lap><Track>${a}${milieu}${fin}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`,
  );
const tour = '</Track></Lap><Lap><Track>';
it('deux tours réguliers de la même activité donnent la même sortie qu’une seule piste', () => {
  expect(resumer(lire(tour))).toEqual(resumer(lire('')));
  expect(resumer(lire(tour))).toMatchObject({ distanceM: 334, dureeS: 180, dPlusM: 30 });
});
it.each([tour.replace('<Lap>', '</Activity><Activity><Lap>'), '</Track><Track>', tour + tour, tour + '<Trackpoint/>'])(
  'séparation conservée %s',
  (limite) => {
    expect(resumer(lire(limite))).toMatchObject({ distanceM: 222, dPlusM: 20 });
  },
);
it.each([null, 360])('absence de continuité temporelle à %s', (t) => {
  expect(resumer(lire(tour, point(2, t) + point(3, t === null ? null : t + 60)))).toMatchObject({
    distanceM: 222,
    dPlusM: 20,
  });
});
it('sans accord, le saut de position entre tours ne change aucun chiffre', () => {
  const sans = (fin: string) =>
    chiffresImport({ points: lire(tour, fin), distanceTotaleM: null, dureeTotaleS: null }, false);
  expect(sans(b.replaceAll('>0.00', '>1.00'))).toEqual(sans(b));
});
it('aucun temps de passage ne traverse une interruption', () => {
  const r = resumer(lire('</Track><Track>', point(10, 600) + point(20, 840) + point(30, 1080)));
  expect(r.kilometres[0]).toMatchObject({ dureeS: null, allureSKm: null });
  expect(r.kilometres[1]?.dureeS).toBeCloseTo(215.8, 1);
});
