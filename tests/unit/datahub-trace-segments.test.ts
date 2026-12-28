import { describe, expect, it } from 'vitest';
import { chiffresImport } from '@/lib/domain/confidentialite-gps';
import { ecrireDessin, lireDessin } from '@/lib/domain/trace-stockee';
import { parserGpx, parserTcx, resumer, totauxTcx } from '@/lib/domain/traces';

const heure = (secondes: number) => new Date(Date.UTC(2026, 4, 1, 12, 0, secondes)).toISOString();
const tp = (lon: string, secondes?: number) =>
  `<Trackpoint>${secondes === undefined ? '' : `<Time>${heure(secondes)}</Time>`}<Position><LatitudeDegrees>0</LatitudeDegrees><LongitudeDegrees>${lon}</LongitudeDegrees></Position></Trackpoint>`;
const gp = (lon: string, secondes?: number) =>
  `<trkpt lat="0" lon="${lon}">${secondes === undefined ? '' : `<time>${heure(secondes)}</time>`}</trkpt>`;
const track = (...points: string[]) => `<Track>${points.join('')}</Track>`;
const lap = (...tracks: string[]) => `<Lap>${tracks.join('')}</Lap>`;
const activity = (...laps: string[]) => `<Activity Sport="Running">${laps.join('')}</Activity>`;
const tcx = (...activities: string[]) =>
  `<TrainingCenterDatabase><Activities>${activities.join('')}</Activities></TrainingCenterDatabase>`;

describe('traces discontinues : aucune liaison GPS inventée', () => {
  it.each([
    ['pistes', tcx(activity(lap(track(tp('0', 0), tp('0.001', 60)), track(tp('0.020', 360), tp('0.021', 420)))))],
    ['tours', tcx(activity(lap(track(tp('0', 0), tp('0.001', 60))), lap(track(tp('0.020', 360), tp('0.021', 420)))))],
    [
      'activités',
      tcx(activity(lap(track(tp('0', 0), tp('0.001', 60)))), activity(lap(track(tp('0.020', 360), tp('0.021', 420))))),
    ],
    ['pistes sans heure', tcx(activity(lap(track(tp('0'), tp('0.001')), track(tp('0.020'), tp('0.021')))))],
    [
      'pistes commençant par un point invalide',
      tcx(activity(lap(track(tp('0', 0), tp('0.001', 60)), track(tp('181', 300), tp('0.020', 360), tp('0.021', 420))))),
    ],
  ])('TCX : coupe les %s même si la vitesse apparente est plausible', (_cas, xml) => {
    const points = parserTcx(xml);
    const resume = resumer(points);
    expect(resume.distanceM).toBe(222);
    expect(points.map((p) => Boolean(p.debutSegment))).toEqual([false, false, true, false]);
    expect(resume.kilometres).toEqual([]);
  });

  it('le calcul d’import TCX n’ajoute aucune liaison, avec ou sans choix des positions', () => {
    const xml = tcx(activity(lap(track(tp('0', 0), tp('0.001', 60)), track(tp('0.020', 360), tp('0.021', 420)))));
    const points = parserTcx(xml);
    const totaux = totauxTcx(xml);
    const fichier = { points, distanceTotaleM: totaux.distanceM, dureeTotaleS: totaux.dureeS };
    expect(chiffresImport(fichier, true)).toMatchObject({
      positionsUtilisees: true,
      distanceM: 222,
      dureeS: 420,
      kilometres: [],
    });
    expect(chiffresImport(fichier, false)).toMatchObject({
      positionsUtilisees: false,
      distanceM: null,
      dureeS: 420,
      kilometres: [],
    });
  });

  it('GPX : distingue deux pistes, garde le premier point valide et la durée écoulée', () => {
    const xml = `<gpx><trk><trkseg>${gp('0', 0)}${gp('0.001', 60)}</trkseg></trk>
      <trk><trkseg>${gp('181', 300)}${gp('0.020', 360)}${gp('0.021', 420)}</trkseg></trk></gpx>`;
    expect(resumer(parserGpx(xml))).toMatchObject({ distanceM: 222, dureeS: 420, kilometres: [] });
  });

  it('TCX : conserve la distance et le temps écoulé sur une piste continue', () => {
    const xml = tcx(activity(lap(track(tp('0', 0), tp('0.001', 60), tp('0.002', 120)))));
    expect(resumer(parserTcx(xml))).toMatchObject({ distanceM: 222, dureeS: 120 });
  });

  it('un kilomètre sans passage horodaté rend inconnu le temps du kilomètre suivant, sans contaminer les suivants', () => {
    const xml = `<gpx><trk><trkseg>${gp('0', 0)}${gp('0.005', 120)}${gp('0.010')}${gp('0.015', 360)}
      ${gp('0.020', 480)}${gp('0.025', 600)}${gp('0.030', 720)}</trkseg></trk></gpx>`;
    const resume = resumer(parserGpx(xml));
    expect(resume.kilometres).toHaveLength(3);
    expect(resume.kilometres[0]).toMatchObject({ dureeS: null, allureSKm: null });
    expect(resume.kilometres[1]).toMatchObject({ dureeS: null, allureSKm: null });
    expect(resume.kilometres[2]?.dureeS).toBeCloseTo(215.8, 1);
  });

  it('le premier passage ne fabrique pas la durée d’un départ non horodaté', () => {
    const xml = `<gpx><trk><trkseg>${gp('0')}${gp('0.005', 120)}${gp('0.010', 240)}
      ${gp('0.015', 360)}${gp('0.020', 480)}</trkseg></trk></gpx>`;
    const resume = resumer(parserGpx(xml));
    expect(resume.kilometres[0]).toMatchObject({ dureeS: null, allureSKm: null });
    expect(resume.kilometres[1]?.dureeS).toBeCloseTo(215.8, 1);
  });
});

describe('dénivelé mesuré : le saut entre segments ne devient jamais du dénivelé', () => {
  it('sur GPX, cumule seulement les variations internes aux segments, avec ou sans positions', () => {
    const xml = `<gpx><trk><trkseg>
      <trkpt lat="0" lon="0"><ele>100</ele></trkpt><trkpt lat="0" lon="0.001"><ele>110</ele></trkpt>
      </trkseg><trkseg>
      <trkpt lat="0" lon="0.020"><ele>1000</ele></trkpt><trkpt lat="0" lon="0.021"><ele>990</ele></trkpt>
      </trkseg></trk></gpx>`;
    const points = parserGpx(xml);
    expect(resumer(points)).toMatchObject({ dPlusM: 10, dMoinsM: 10 });
    for (const positions of [true, false]) {
      expect(chiffresImport({ points, distanceTotaleM: null, dureeTotaleS: null }, positions)).toMatchObject({
        dPlusM: 10,
        dMoinsM: 10,
      });
    }
  });

  it('sur TCX, conserve les totaux explicites et ignore le dénivelé entre pistes', () => {
    const altitude = (lon: string, ele: number) =>
      tp(lon).replace('</Trackpoint>', `<AltitudeMeters>${ele}</AltitudeMeters></Trackpoint>`);
    const xml = tcx(
      activity(
        lap(
          '<TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>2500</DistanceMeters>',
          track(altitude('0', 1000), altitude('0.001', 990)),
          track(altitude('0.020', 100), altitude('0.021', 110)),
        ),
      ),
    );
    const points = parserTcx(xml);
    const totaux = totauxTcx(xml);
    expect(totaux).toEqual({ distanceM: 2500, dureeS: 600 });
    const fichier = { points, distanceTotaleM: totaux.distanceM, dureeTotaleS: totaux.dureeS };
    expect(chiffresImport(fichier, true)).toMatchObject({ distanceM: 222, dureeS: 600, dPlusM: 10, dMoinsM: 10 });
    expect(chiffresImport(fichier, false)).toMatchObject({ distanceM: 2500, dureeS: 600, dPlusM: 10, dMoinsM: 10 });
  });

  it('réinitialise la référence au début du segment, même si ce premier point est sans altitude', () => {
    const xml = `<gpx><trk><trkseg>
      <trkpt lat="0" lon="0"><ele>100</ele></trkpt><trkpt lat="0" lon="0.001"><ele>104</ele></trkpt>
      </trkseg><trkseg>
      <trkpt lat="0" lon="0.020"/><trkpt lat="0" lon="0.021"><ele>500</ele></trkpt>
      <trkpt lat="0" lon="0.022"><ele>506</ele></trkpt></trkseg></trk></gpx>`;
    const points = parserGpx(xml);
    expect(resumer(points)).toMatchObject({ dPlusM: 10, dMoinsM: 0 });
    expect(chiffresImport({ points, distanceTotaleM: null, dureeTotaleS: null }, false)).toMatchObject({
      dPlusM: 10,
      dMoinsM: 0,
    });
  });

  it('un saut GPS rejeté ne crée pas de pente avec positions ; sans accord le calcul reste indépendant des coordonnées', () => {
    const xml = `<gpx><trk><trkseg>
      <trkpt lat="0" lon="0"><time>${heure(0)}</time><ele>100</ele></trkpt>
      <trkpt lat="0" lon="0.001"><time>${heure(60)}</time><ele>110</ele></trkpt>
      <trkpt lat="0" lon="1"><time>${heure(70)}</time><ele>1000</ele></trkpt>
      <trkpt lat="0" lon="1.001"><time>${heure(130)}</time><ele>990</ele></trkpt>
      </trkseg></trk></gpx>`;
    const points = parserGpx(xml);
    expect(resumer(points)).toMatchObject({ dPlusM: 10, dMoinsM: 10 });
    const sansPositions = (p: typeof points) =>
      chiffresImport({ points: p, distanceTotaleM: null, dureeTotaleS: null }, false);
    const parcoursContinu = parserGpx(xml.replace('lon="1"', 'lon="0.002"').replace('lon="1.001"', 'lon="0.003"'));
    expect(sansPositions(points)).toEqual(sansPositions(parcoursContinu));
    expect(sansPositions(points)).toMatchObject({ dPlusM: 900, dMoinsM: 10 });
  });

  it('les fractions de mètre sont additionnées avant l’arrondi global et aucune altitude n’est imputée', () => {
    const xml = `<gpx><trk><trkseg>
      <trkpt lat="0" lon="0"><ele>100</ele></trkpt><trkpt lat="0" lon="0.001"><ele>103.4</ele></trkpt>
      </trkseg><trkseg>
      <trkpt lat="0" lon="0.020"><ele>200</ele></trkpt><trkpt lat="0" lon="0.021"><ele>203.4</ele></trkpt>
      </trkseg><trkseg><trkpt lat="0" lon="0.030"/><trkpt lat="0" lon="0.031"/></trkseg>
      </trk></gpx>`;
    expect(resumer(parserGpx(xml))).toMatchObject({ dPlusM: 7, dMoinsM: 0 });
    const sansAltitude = parserGpx(`<gpx><trk><trkseg>${gp('0')}${gp('0.001')}</trkseg></trk></gpx>`);
    expect(chiffresImport({ points: sansAltitude, distanceTotaleM: null, dureeTotaleS: null }, false)).toMatchObject({
      dPlusM: null,
      dMoinsM: null,
    });
  });
  it('le dessin envoyé au serveur ne contient pas la provenance de la rupture GPS', () => {
    const premier = Array.from({ length: 6 }, (_, i) => gp(String(i * 0.001), i * 60));
    const second = Array.from({ length: 6 }, (_, i) => gp(String(1 + i * 0.001), 310 + i * 60));
    const xml = `<gpx><trk><trkseg>${[...premier, ...second].join('')}</trkseg></trk></gpx>`;
    const points = parserGpx(xml);
    expect(points.some((p) => p.debutSegment)).toBe(true);
    const dessin = ecrireDessin(points, { masqueDepartArriveeM: 200, zones: [] });
    expect(lireDessin(dessin)?.masquee).toBe(false);
    const trace = lireDessin(dessin)?.trace;
    expect(Object.keys(trace ?? {}).sort()).toEqual(['coupes', 'h', 'pts', 'v', 'w']);
    expect(dessin).not.toMatch(/debutSegmentGps|debutSegment|latitude|longitude|horodatage/);
  });
});
