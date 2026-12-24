import { describe, expect, it } from 'vitest';
import { denivele, distanceHaversineM, parserGpx, parserTcx, resumer, totauxTcx } from '@/lib/domain/traces';
import { parserFit } from '@/lib/domain/fit';

const GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="exemple" xmlns="http://www.topografix.com/GPX/1/1">
  <trk><trkseg>
    <trkpt lat="45.5000" lon="-73.6000"><ele>10</ele><time>2026-05-01T12:00:00Z</time></trkpt>
    <trkpt lat="45.5010" lon="-73.6000"><ele>14</ele><time>2026-05-01T12:00:30Z</time></trkpt>
    <trkpt lat="45.5020" lon="-73.6000"><ele>11</ele><time>2026-05-01T12:01:00Z</time></trkpt>
  </trkseg></trk>
</gpx>`;

const TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities><Activity Sport="Running"><Id>2026-05-01T12:00:00Z</Id>
    <Lap StartTime="2026-05-01T12:00:00Z"><Track>
      <Trackpoint><Time>2026-05-01T12:00:00Z</Time><Position><LatitudeDegrees>45.5</LatitudeDegrees><LongitudeDegrees>-73.6</LongitudeDegrees></Position><AltitudeMeters>100</AltitudeMeters><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint>
      <Trackpoint><Time>2026-05-01T12:00:10Z</Time><Position><LatitudeDegrees>45.501</LatitudeDegrees><LongitudeDegrees>-73.6</LongitudeDegrees></Position><AltitudeMeters>102</AltitudeMeters><HeartRateBpm><Value>156</Value></HeartRateBpm></Trackpoint>
    </Track></Lap>
  </Activity></Activities>
</TrainingCenterDatabase>`;

describe('distance et dénivelé', () => {
  it('mesure un degré de latitude à environ 111,2 km', () => {
    const d = distanceHaversineM({ lat: 0, lon: 0 }, { lat: 1, lon: 0 });
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111400);
  });

  it('compte le dénivelé avec hystérésis de 3 m', () => {
    // Référence à 100 m : +2 et -1 restent sous le seuil ; +5 franchit le seuil.
    expect(denivele([100, 102, 99, 105])).toEqual({ dPlusM: 5, dMoinsM: 0 });
    // Référence à 100 m : -3 franchit le seuil (référence 97), puis +4.
    expect(denivele([100, 97, 101])).toEqual({ dPlusM: 4, dMoinsM: 3 });
    expect(denivele([])).toEqual({ dPlusM: 0, dMoinsM: 0 });
  });
});

describe('GPX et TCX', () => {
  it('lit les points GPX avec altitude et horodatage', () => {
    const points = parserGpx(GPX);
    expect(points).toHaveLength(3);
    expect(points[0]).toMatchObject({ lat: 45.5, lon: -73.6, ele: 10 });
    expect(points[0]?.t).toBe(Date.parse('2026-05-01T12:00:00Z'));
  });

  it('résume une sortie GPX : distance, durée, allure, dénivelé', () => {
    const r = resumer(parserGpx(GPX));
    expect(r.distanceM).toBeGreaterThan(218);
    expect(r.distanceM).toBeLessThan(226);
    expect(r.dureeS).toBe(60);
    expect(r.dPlusM).toBe(4);
    expect(r.dMoinsM).toBe(3);
    expect(r.kilometres).toEqual([]);
    expect(r.debut).toBe('2026-05-01T12:00:00.000Z');
  });

  it('lit la fréquence cardiaque et l’altitude d’un TCX', () => {
    const points = parserTcx(TCX);
    expect(points).toHaveLength(2);
    expect(points[1]).toMatchObject({ ele: 102, fc: 156 });
    const r = resumer(points);
    expect(r.fcMax).toBe(156);
    expect(r.fcMoyenne).toBe(153);
  });

  it('lit les totaux des tours d’un TCX, sans les positions', () => {
    expect(totauxTcx(TCX)).toEqual({ distanceM: null, dureeS: null });
    const deuxTours = `<TrainingCenterDatabase><Activities><Activity Sport="Running">
      <Lap><TotalTimeSeconds>600.5</TotalTimeSeconds><DistanceMeters>2000</DistanceMeters><Track>
        <Trackpoint><DistanceMeters>999999</DistanceMeters></Trackpoint></Track></Lap>
      <Lap><TotalTimeSeconds>300</TotalTimeSeconds><DistanceMeters>1000.5</DistanceMeters></Lap>
      <Lap><TotalTimeSeconds>-5</TotalTimeSeconds><DistanceMeters>abc</DistanceMeters></Lap>
    </Activity></Activities></TrainingCenterDatabase>`;
    // Seuls les totaux des tours comptent, pas les distances cumulées des points.
    expect(totauxTcx(deuxTours)).toEqual({ distanceM: 3000.5, dureeS: 900.5 });
    expect(totauxTcx('<gpx/>')).toEqual({ distanceM: null, dureeS: null });
  });

  it('calcule le temps du premier kilomètre par interpolation', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({
      lat: 45 + i * 0.001,
      lon: -73,
      t: Date.UTC(2026, 4, 1, 12) + i * 10000,
    }));
    const r = resumer(points);
    expect(r.kilometres).toHaveLength(1);
    expect(r.kilometres[0]?.km).toBe(1);
    expect(r.kilometres[0]?.dureeS).toBeCloseTo(89.9, 1);
  });

  it('ignore les points sans coordonnées valides', () => {
    expect(parserGpx('<gpx><trk><trkseg><trkpt lat="abc" lon="1"/></trkseg></trk></gpx>')).toEqual([]);
  });
});

/** Encodeur FIT minimal pour fabriquer un fichier de test (définitions little-endian, messages record et session). */
function fitDeTest(): Uint8Array {
  const u32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
  const i32 = (n: number) => u32(n);
  const u16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
  const semi = (deg: number) => Math.round((deg * 2147483648) / 180);
  const corps: number[] = [];
  // Définition locale 0 : record (20) avec timestamp, lat, lon, altitude, fréquence cardiaque.
  corps.push(0x40, 0x00, 0x00, ...u16(20), 5, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 2, 2, 0x84, 3, 1, 0x02);
  // Définition locale 1 : session (18) avec distance (9), durée (8), sport (5).
  corps.push(0x41, 0x00, 0x00, ...u16(18), 3, 9, 4, 0x86, 8, 4, 0x86, 5, 1, 0x00);
  // Deux records puis la session.
  corps.push(0x00, ...u32(1000), ...i32(semi(45.5)), ...i32(semi(-73.6)), ...u16((100 + 500) * 5), 150);
  corps.push(0x00, ...u32(1010), ...i32(semi(45.501)), ...i32(semi(-73.6)), ...u16((102 + 500) * 5), 152);
  corps.push(0x01, ...u32(222400), ...u32(600000), 1);
  const entete = [14, 0x10, 0x00, 0x00, ...u32(corps.length), 0x2e, 0x46, 0x49, 0x54, 0x00, 0x00];
  return new Uint8Array([...entete, ...corps, 0x00, 0x00]);
}

/** Fichier FIT sans aucune position : une ou plusieurs sessions (début, distance en cm, durée en ms, sport, sous-type). */
function sessionsFit(
  sessions: { debut: number; distance: number; duree: number; sport: number; sousSport: number }[],
): Uint8Array {
  const u32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
  const corps: number[] = [0x40, 0, 0, 18, 0, 5, 2, 4, 0x86, 9, 4, 0x86, 8, 4, 0x86, 5, 1, 0x00, 6, 1, 0x00];
  for (const s of sessions) {
    corps.push(0x00, ...u32(s.debut), ...u32(s.distance), ...u32(s.duree), s.sport, s.sousSport);
  }
  return new Uint8Array([14, 0x10, 0, 0, ...u32(corps.length), 0x2e, 0x46, 0x49, 0x54, 0, 0, ...corps, 0, 0]);
}

describe('FIT', () => {
  it('décode les records (position, altitude, fréquence cardiaque, horodatage)', () => {
    const { points } = parserFit(fitDeTest());
    expect(points).toHaveLength(2);
    expect(points[0]?.lat).toBeCloseTo(45.5, 6);
    expect(points[0]?.lon).toBeCloseTo(-73.6, 6);
    expect(points[0]?.ele).toBe(100);
    expect(points[0]?.fc).toBe(150);
    expect(points[1]?.ele).toBe(102);
    expect(points[0]?.t).toBe((Date.UTC(1989, 11, 31) / 1000 + 1000) * 1000);
  });

  it('lit les totaux de la session (distance, durée, sport)', () => {
    const { session } = parserFit(fitDeTest());
    expect(session).toEqual({ distanceM: 2224, dureeS: 600, sport: 1 });
  });

  it('garde l’heure de départ et le sous-type de la session : une course sur tapis n’a pas de position', () => {
    const { points, session } = parserFit(
      sessionsFit([{ debut: 5000, distance: 800_000, duree: 2_700_000, sport: 1, sousSport: 1 }]),
    );
    expect(points).toEqual([]);
    expect(session).toEqual({
      distanceM: 8000,
      dureeS: 2700,
      sport: 1,
      sousSport: 1,
      debut: new Date((Date.UTC(1989, 11, 31) / 1000 + 5000) * 1000).toISOString(),
    });
  });

  it('un triathlon additionne ses épreuves et n’est pas une course ; une session écrite deux fois compte une fois', () => {
    const triathlon = parserFit(
      sessionsFit([
        { debut: 5000, distance: 150_000, duree: 1_800_000, sport: 5, sousSport: 0 },
        { debut: 7000, distance: 4_000_000, duree: 4_200_000, sport: 2, sousSport: 0 },
        { debut: 12_000, distance: 1_000_000, duree: 2_700_000, sport: 1, sousSport: 0 },
      ]),
    ).session;
    expect(triathlon).toMatchObject({ distanceM: 51_500, dureeS: 8700, plusieursSports: true });
    expect(triathlon.debut).toBe(new Date((Date.UTC(1989, 11, 31) / 1000 + 5000) * 1000).toISOString());
    const course = { debut: 5000, distance: 500_000, duree: 1_500_000, sport: 1, sousSport: 0 };
    expect(parserFit(sessionsFit([course, course])).session).toMatchObject({ distanceM: 5000, dureeS: 1500, sport: 1 });
  });

  it("refuse ce qui n'est pas un fichier FIT", () => {
    expect(() => parserFit(new Uint8Array(20))).toThrow(RangeError);
  });
});
