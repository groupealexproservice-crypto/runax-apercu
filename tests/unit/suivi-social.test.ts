import { describe, expect, it } from 'vitest';
import { recordsParDistance } from '@/lib/domain/records';
import { classementDistance, validerNomSocial } from '@/lib/domain/social';
import { DISTANCE_MIN_SUIVI_M, allureSuivi, distanceSuiviM, pointsUtilisables } from '@/lib/domain/suivi-direct';
import { ecrireDessin, lireDessin } from '@/lib/domain/trace-stockee';
import { estDateIso } from '@/lib/domain/validation';
import { COURUE } from '../partages/stockages';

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
    expect(allureSuivi(1000, 299.6)).toBe('5:00 /km');
  });

  it('ne donne aucune allure tant que la distance mesurée est trop courte pour être sûre', () => {
    expect(allureSuivi(DISTANCE_MIN_SUIVI_M - 1, 30)).toBe('—');
    expect(allureSuivi(DISTANCE_MIN_SUIVI_M, 30)).toBe('5:00 /km');
    expect(allureSuivi(1000, 0)).toBe('—');
  });

  it('retire un saut GPS sans jeter le reste de la trace', () => {
    const points = [
      { lat: 45.5, lon: -73.6, t: 0 },
      { lat: 45.501, lon: -73.6, t: 60_000 },
      { lat: 46.5, lon: -73.6, t: 61_000 },
      { lat: 45.502, lon: -73.6, t: 120_000 },
    ];
    const gardes = pointsUtilisables(points);
    expect(gardes).toHaveLength(3);
    expect(gardes.map((point) => point.t)).toEqual([0, 60_000, 120_000]);
    // Une heure qui recule ou se répète n'est pas un nouveau point.
    expect(pointsUtilisables([...points.slice(0, 2), { lat: 45.5015, lon: -73.6, t: 60_000 }])).toHaveLength(2);
    expect(estDateIso('2026-02-31')).toBe(false);
    expect(estDateIso('2026-02-28')).toBe(true);
  });

  it('ne compte ni ne dessine le trajet fait pendant une pause', () => {
    // Tronçons de 333 m, séparés par un trajet de 1,9 km pendant la pause.
    const avant = [0, 1, 2, 3].map((rang) => ({ lat: 45.5 + rang * 0.001, lon: -73.6, t: rang * 35_000 }));
    const apres = [20, 21, 22, 23].map((rang, i) => ({
      lat: 45.5 + rang * 0.001,
      lon: -73.6,
      t: 200_000 + i * 35_000,
      debutSegment: i === 0,
    }));
    const points = pointsUtilisables([...avant, ...apres]);
    expect(points).toHaveLength(8);
    expect(distanceSuiviM(points)).toBe(667);
    // Le dessin garde la coupure : une seconde partie s'ouvre au lieu d'un trait qui traverse la pause.
    const dessin = lireDessin(ecrireDessin(points, { masqueDepartArriveeM: 0, zones: [] }));
    expect(dessin?.trace?.coupes).toHaveLength(1);
  });

  it('garde le début d’un tronçon quand sa première position est retirée, même après un trajet en voiture', () => {
    const points = pointsUtilisables([
      { lat: 45.5, lon: -73.6, t: 0 },
      // Heure répétée : ce point est retiré, le suivant ouvre le tronçon à sa place.
      { lat: 45.52, lon: -73.6, t: 0, debutSegment: true },
      { lat: 45.6, lon: -73.6, t: 60_000, debutSegment: false },
      { lat: 45.601, lon: -73.6, t: 95_000, debutSegment: false },
    ]);
    expect(points.map((point) => point.debutSegment ?? false)).toEqual([false, true, false]);
    expect(distanceSuiviM(points)).toBe(111);
  });
});

describe('records et classements', () => {
  it('retient un record sur 1 km seulement dans la marge de 2 %', () => {
    const records = recordsParDistance([
      { ...COURUE, titre: '1 km', date: '2026-12-02', distanceM: 1010, dureeS: 240, allure: '3:58 /km' },
      { ...COURUE, titre: 'trop long', date: '2026-12-03', distanceM: 1100, dureeS: 200, allure: '3:02 /km' },
    ]);
    expect(records.find((record) => record.id === '1km')?.sortie?.titre).toBe('1 km');
  });

  it('ignore les sorties privées et les personnes hors du club', () => {
    const base = {
      date: '2026-12-10',
      distanceM: 5000,
      dureeS: 1800,
      sport: 'course' as const,
      origine: 'saisie',
      creeLe: '2026-12-10T12:00:00.000Z',
      partage: 'membres' as const,
      masquee: false,
    };
    const rangs = classementDistance(
      ['a', 'b'],
      [
        { ...base, id: '1', auteurId: 'a' },
        { ...base, id: '2', auteurId: 'a', date: '2026-12-11', distanceM: 8000, partage: 'prive' },
        { ...base, id: '3', auteurId: 'b', distanceM: 3000, masquee: true },
        { ...base, id: '4', auteurId: 'c', distanceM: 9000 },
      ],
      '2026-12-01',
      '2026-12-31',
    );
    expect(rangs).toEqual([{ usagerId: 'a', distanceM: 5000, sorties: 1 }]);
    expect(validerNomSocial('ab', 'nom').ok).toBe(false);
  });
});
