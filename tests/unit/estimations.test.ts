/** Temps estimés : une fourchette, la formule du calculateur public, et le silence quand rien ne permet d'estimer. */
import { describe, expect, it } from 'vitest';
import { predireRiegel } from '@/lib/domain/riegel';
import { arrondirTemps, estimerTemps, referencePourEstimer, type SortieDeReference } from '@/lib/domain/estimations';

const min = (minutes: number, secondes = 0) => minutes * 60 + secondes;
const sortie = (partiel: Partial<SortieDeReference>): SortieDeReference => ({
  id: 's1',
  date: '2026-11-15',
  type: 'course',
  sport: 'course',
  terrain: 'route',
  distanceM: 10_050,
  dureeS: min(45),
  deniveleM: 20,
  rpe: null,
  doublonDe: null,
  ...partiel,
});

describe('temps estimé sur une autre distance', () => {
  it('donne la valeur du calculateur public, entourée de 4 %, jusqu’au semi-marathon', () => {
    const estimation = estimerTemps({ distanceM: 10_000, dureeS: min(45) }, 21_097.5);
    const centre = predireRiegel(min(45), 10, 21.0975);
    expect(estimation).toMatchObject({ methode: 'riegel' });
    expect(estimation?.centrale).toBe(arrondirTemps(centre));
    expect(estimation?.basse).toBe(arrondirTemps(centre * 0.96));
    expect(estimation?.haute).toBe(arrondirTemps(centre * 1.04));
  });

  it('au marathon, applique les écarts publiés : jamais un temps plus rapide que la formule', () => {
    const estimation = estimerTemps({ distanceM: 21_097.5, dureeS: min(105) }, 42_195);
    const formule = min(105) * 2 ** 1.07;
    expect(estimation).toMatchObject({ methode: 'riegel-marathon' });
    expect(estimation?.basse).toBe(arrondirTemps(formule * 1.012));
    expect(estimation?.centrale).toBe(arrondirTemps(formule * 1.043));
    expect(estimation?.haute).toBe(arrondirTemps(formule * 1.084));
    expect(estimation?.basse).toBeGreaterThan(formule);
  });

  it('se tait quand la distance courue est trop loin de la distance visée', () => {
    expect(estimerTemps({ distanceM: 5_000, dureeS: min(22) }, 42_195)).toBeNull();
    expect(estimerTemps({ distanceM: 10_000, dureeS: min(45) }, 42_195)).not.toBeNull();
    expect(estimerTemps({ distanceM: 1_000, dureeS: 200 }, 5_000)).toBeNull();
    expect(estimerTemps({ distanceM: 42_195, dureeS: min(220) }, 5_000)).toBeNull();
    expect(estimerTemps({ distanceM: 10_000, dureeS: 0 }, 5_000)).toBeNull();
  });

  it('arrondit un temps estimé : à 5 secondes, puis à 30 secondes, puis à la minute', () => {
    expect(arrondirTemps(min(19, 58))).toBe(min(20));
    expect(arrondirTemps(min(47, 14))).toBe(min(47));
    expect(arrondirTemps(min(47, 16))).toBe(min(47, 30));
    expect(arrondirTemps(min(219, 29))).toBe(min(219));
  });
});

describe('sortie qui sert de référence', () => {
  const AUJOURDHUI = '2026-12-25';

  it('ne prend qu’un effort de course, sur le plat, des six derniers mois', () => {
    expect(referencePourEstimer([sortie({ type: 'facile' })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ type: 'tempo', rpe: 9 })], AUJOURDHUI)?.id).toBe('s1');
    expect(referencePourEstimer([sortie({ type: 'tempo', rpe: 7 })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ terrain: 'sentier' })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ deniveleM: 150 })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ date: '2026-06-25' })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ date: '2026-06-26' })], AUJOURDHUI)?.id).toBe('s1');
    expect(referencePourEstimer([sortie({ sport: 'marche' })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ doublonDe: 's0' })], AUJOURDHUI)).toBeNull();
    expect(referencePourEstimer([sortie({ distanceM: 2_900, dureeS: min(10) })], AUJOURDHUI)).toBeNull();
  });

  it('garde la meilleure performance, pas la plus récente', () => {
    const lente = sortie({ id: 'lente', date: '2026-12-20', dureeS: min(52) });
    const cinq = sortie({ id: 'cinq', date: '2026-10-01', distanceM: 5_000, dureeS: min(20, 30) });
    expect(referencePourEstimer([lente, cinq, sortie({})], AUJOURDHUI)?.id).toBe('cinq');
  });

  it('écarte une allure impossible au lieu d’en tirer un temps', () => {
    const fausse = sortie({ id: 'fausse', dureeS: min(18) });
    expect(referencePourEstimer([fausse, sortie({})], AUJOURDHUI)?.id).toBe('s1');
  });
});
