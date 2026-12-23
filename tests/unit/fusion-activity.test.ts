import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyse, clock, duration, kmBetween, readGPX } from '@/lib/domain/activite-fusion';
import { parserGpx, resumer } from '@/lib/domain/traces';

describe('activity.mjs', () => {
  it('Temps', () => {
    expect(duration('1:03:11')).toBe(3791);
    expect(clock(239.9)).toBe('4:00');
    expect(() => duration('4:70')).toThrow();
  });

  it('Kilomètres et interpolation', () => {
    const resultat = analyse([
      [
        [0, 0, 0],
        [0, 0.02, 600],
      ],
    ]);
    expect(resultat.splits.length).toBe(2);
    expect(Math.abs((resultat.splits[0] ?? 0) - 270)).toBeLessThan(1);
    expect(resultat.seconds).toBe(600);
  });

  it('Segments séparés', () => {
    const resultat = analyse([
      [
        [0, 0, 1],
        [0, 0.01, 301],
      ],
      [
        [5, 4, 601],
        [5, 4.01, 901],
      ],
    ]);
    expect(resultat.km).toBeLessThan(2.3);
    expect(resultat.km).toBeGreaterThan(2.2);
    expect(resultat.seconds).toBe(900);
  });

  it('GPS invalide', () => {
    expect(() =>
      analyse([
        [
          [0, 0, 10],
          [0, 0.1, 1],
        ],
      ]),
    ).toThrow();
    expect(() =>
      analyse([
        [
          [0, 0, 1],
          [0, 10, 2],
        ],
      ]),
    ).toThrow();
    expect(kmBetween([0, 0], [0, 0])).toBe(0);
  });

  it('exemple.gpx donne deux kilomètres complets', () => {
    const xml = readFileSync(path.resolve('tests/fixtures/exemple.gpx'), 'utf8');
    const resultat = readGPX(xml);
    expect(resultat.splits.length).toBe(2);
  });

  it('l’import refuse une heure sans fuseau, coupe la trace à un saut GPS et ne relie pas deux segments', () => {
    expect(() =>
      parserGpx(
        '<gpx><trk><trkseg><trkpt lat="45.5" lon="-73.6"><time>2025-12-15T14:00:00</time></trkpt><trkpt lat="45.501" lon="-73.6"><time>2025-12-15T14:01:00</time></trkpt></trkseg></trk></gpx>',
      ),
    ).toThrow(/fuseau/);
    // Un tunnel ou une première position fausse ne font pas perdre le fichier : le saut ouvre une nouvelle partie, dont
    // la distance n'est pas comptée. Un point sans heure entre deux points horodatés ne cache pas le saut.
    const saut = parserGpx(
      '<gpx><trk><trkseg><trkpt lat="0" lon="0"><time>2025-12-15T14:00:00Z</time></trkpt><trkpt lat="0" lon="1"><time>2025-12-15T14:00:10Z</time></trkpt><trkpt lat="0" lon="1.001"><time>2025-12-15T14:00:40Z</time></trkpt></trkseg></trk></gpx>',
    );
    expect(saut.map((point) => point.debutSegment === true)).toEqual([false, true, false]);
    expect(Math.round(resumer(saut).distanceM)).toBe(111);
    const cache = parserGpx(
      '<gpx><trk><trkseg><trkpt lat="0" lon="0"><time>2025-12-15T14:00:00Z</time></trkpt><trkpt lat="0" lon="0.5"></trkpt><trkpt lat="0" lon="1"><time>2025-12-15T14:00:10Z</time></trkpt></trkseg></trk></gpx>',
    );
    expect(cache.map((point) => point.debutSegment === true)).toEqual([false, true, true]);
    expect(resumer(cache).distanceM).toBe(0);
    const deux = parserGpx(`<gpx><trk>
      <trkseg>
        <trkpt lat="0" lon="0"><time>2025-12-15T14:00:00Z</time></trkpt>
        <trkpt lat="0" lon="0.01"><time>2025-12-15T14:05:00Z</time></trkpt>
      </trkseg>
      <trkseg>
        <trkpt lat="5" lon="4"><time>2025-12-15T14:10:00Z</time></trkpt>
        <trkpt lat="5" lon="4.01"><time>2025-12-15T14:15:00Z</time></trkpt>
      </trkseg>
    </trk></gpx>`);
    const resume = resumer(deux);
    expect(resume.distanceM).toBeGreaterThan(2200);
    expect(resume.distanceM).toBeLessThan(2300);
  });

  it('refuse une heure sans fuseau et une déclaration XML', () => {
    expect(() =>
      readGPX(
        '<gpx><trk><trkseg><trkpt lat="45.5" lon="-73.6"><time>2025-12-15T14:00:00</time></trkpt></trkseg></trk></gpx>',
      ),
    ).toThrow(/fuseau/);
    expect(() => readGPX('<!DOCTYPE gpx><gpx></gpx>')).toThrow(/XML/);
  });
});
