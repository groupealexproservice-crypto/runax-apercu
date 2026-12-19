import { describe, expect, it } from 'vitest';
import { recordsParDistance } from '@/lib/domain/records';
import { classementDistance, validerNomSocial } from '@/lib/domain/social';
import { allureSuivi, distanceSuiviM, pointsSuiviEnvoyables, reduirePointsSuivi } from '@/lib/domain/suivi-direct';
import { estDateIso } from '@/lib/domain/validation';

describe('suivi en direct', () => {
  it('additionne une trace courte et ignore un saut trop rapide', () => {
    const points = [
      { lat: 45.5, lon: -73.6, t: 0 },
      { lat: 45.501, lon: -73.6, t: 60_000 },
      { lat: 46.5, lon: -73.6, t: 61_000 },
    ];
    const distance = distanceSuiviM(points);
    expect(distance).toBeGreaterThan(100);
    expect(distance).toBeLessThan(130);
    expect(allureSuivi(1000, 300)).toBe('5:00 /km');
  });

  it('réduit une longue trace en gardant le départ et l’arrivée', () => {
    const points = Array.from({ length: 2500 }, (_, index) => ({ lat: 45 + index / 100000, lon: -73.6, t: index }));
    const reduits = reduirePointsSuivi(points);
    expect(reduits).toHaveLength(2000);
    expect(reduits[0]).toEqual(points[0]);
    expect(reduits.at(-1)).toEqual(points.at(-1));
  });

  it('retire un saut GPS sans jeter le reste de la trace', () => {
    const points = [
      { lat: 45.5, lon: -73.6, t: 0 },
      { lat: 45.501, lon: -73.6, t: 60_000 },
      { lat: 46.5, lon: -73.6, t: 61_000 },
      { lat: 45.502, lon: -73.6, t: 120_000 },
    ];
    const gardes = pointsSuiviEnvoyables(points);
    expect(gardes).toHaveLength(3);
    expect(gardes.map((point) => point.t)).toEqual([0, 60_000, 120_000]);
    expect(estDateIso('2026-02-31')).toBe(false);
    expect(estDateIso('2026-02-28')).toBe(true);
  });
});

describe('records et classements', () => {
  it('retient un record sur 1 km seulement dans la marge de 2 %', () => {
    const records = recordsParDistance([
      { titre: '1 km', date: '2026-12-02', distanceM: 1010, dureeS: 240, allure: '3:58 /km' },
      { titre: 'trop long', date: '2026-12-03', distanceM: 1100, dureeS: 200, allure: '3:02 /km' },
    ]);
    expect(records.find((record) => record.id === '1km')?.sortie?.titre).toBe('1 km');
  });

  it('ignore les sorties privées et les personnes hors du club', () => {
    const rangs = classementDistance(
      ['a', 'b'],
      [
        { auteurId: 'a', date: '2026-12-10', distanceM: 5000, partage: 'membres', masquee: false },
        { auteurId: 'a', date: '2026-12-11', distanceM: 8000, partage: 'prive', masquee: false },
        { auteurId: 'b', date: '2026-12-10', distanceM: 3000, partage: 'membres', masquee: true },
        { auteurId: 'c', date: '2026-12-10', distanceM: 9000, partage: 'membres', masquee: false },
      ],
      '2026-12-01',
      '2026-12-31',
    );
    expect(rangs).toEqual([{ usagerId: 'a', distanceM: 5000, sorties: 1 }]);
    expect(validerNomSocial('ab', 'nom').ok).toBe(false);
  });
});
