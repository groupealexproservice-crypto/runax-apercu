import { describe, expect, it } from 'vitest';
import { chiffresImport } from '@/lib/domain/confidentialite-gps';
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
