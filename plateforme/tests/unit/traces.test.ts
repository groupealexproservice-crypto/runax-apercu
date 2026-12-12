import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  denivele,
  detecterFormat,
  distanceHaversine,
  lireTrace,
  resumer,
} from '@/domain/traces/analyse';
import { lireGpx } from '@/domain/traces/xml';
import { ErreurTrace } from '@/domain/traces/types';

const dossier = join(import.meta.dirname, '../../public/exemples');
const charger = (nom: string): ArrayBuffer => {
  const b = readFileSync(join(dossier, nom));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

describe('géométrie', () => {
  it('un degré de latitude fait environ 111,2 km', () => {
    expect(distanceHaversine({ lat: 45, lon: -73 }, { lat: 46, lon: -73 })).toBeCloseTo(111195, -1);
  });

  it('le dénivelé ignore le bruit sous le seuil', () => {
    expect(denivele([100, 101, 100, 101, 100])).toEqual({ positif: 0, negatif: 0 });
    // 100 → 110 (+10), → 105 (−5), → 120 (+15), → 100 (−20)
    expect(denivele([100, 110, 105, 120, 100])).toEqual({ positif: 25, negatif: 25 });
  });
});

describe('fichiers d’exemple', () => {
  const resumes = (['gpx', 'tcx', 'fit'] as const).map((format) =>
    resumer(lireTrace(format, charger(`exemple-sortie.${format}`))),
  );

  it.each([0, 1, 2])('lit chaque format (%i)', (i) => {
    const r = resumes[i];
    expect(r?.points).toBe(341);
    expect(r?.dureeS).toBe(1700);
    expect(r?.distanceM).toBeGreaterThan(5200);
    expect(r?.distanceM).toBeLessThan(5400);
    expect(r?.tranches).toHaveLength(6);
    expect(r?.profil.length).toBeGreaterThan(100);
  });

  it('les trois formats donnent le même résumé', () => {
    const [gpx, tcx, fit] = resumes;
    expect(tcx?.distanceM).toBeCloseTo(5300, 0);
    expect(fit?.distanceM).toBeCloseTo(5300, 0);
    expect(Math.abs((gpx?.distanceM ?? 0) - 5300)).toBeLessThan(25);
    // L'altitude FIT est quantifiée à 0,2 m : on tolère 5 % d'écart sur le dénivelé.
    const ecart = Math.abs((fit?.denivelePositifM ?? 0) - (tcx?.denivelePositifM ?? 0));
    expect(ecart / (tcx?.denivelePositifM ?? 1)).toBeLessThan(0.05);
    expect(fit?.debut).toBe(tcx?.debut);
  });

  it('calcule une allure moyenne plausible (entre 5:00 et 5:40 /km)', () => {
    const allure = resumes[1]?.allureMoyenneS ?? 0;
    expect(allure).toBeGreaterThan(300);
    expect(allure).toBeLessThan(340);
  });

  it('reconnaît le format par l’extension ou le contenu', () => {
    const fit = new Uint8Array(charger('exemple-sortie.fit'));
    expect(detecterFormat('sortie.bin', fit)).toBe('fit');
    expect(detecterFormat('SORTIE.GPX', new Uint8Array())).toBe('gpx');
    expect(detecterFormat('x', new TextEncoder().encode('<gpx version="1.1">'))).toBe('gpx');
    expect(detecterFormat('x', new Uint8Array(20))).toBeNull();
  });
});

describe('fichiers invalides', () => {
  it('refuse un fichier qui n’est pas une trace', () => {
    expect(() => lireTrace('gpx', new TextEncoder().encode('<html></html>').buffer)).toThrow(
      ErreurTrace,
    );
    expect(() => lireTrace('fit', new Uint8Array(40).buffer)).toThrow(ErreurTrace);
  });

  it('refuse une trace trop courte', () => {
    const un = lireGpx('<gpx><trk><trkseg><trkpt lat="45" lon="-73"/></trkseg></trk></gpx>');
    expect(() => resumer(un)).toThrow(ErreurTrace);
  });

  it('accepte les attributs dans les deux ordres et les guillemets simples', () => {
    const p = lireGpx(`<gpx><trkpt lon='-73.5' lat='45.5'><ele>10</ele></trkpt></gpx>`);
    expect(p).toEqual([{ lat: 45.5, lon: -73.5, ele: 10, t: undefined }]);
  });
});
