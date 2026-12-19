import { describe, expect, it } from 'vitest';
import {
  AGE_MAX_PERMIS,
  ageRevolu,
  AUTRE_PAYS,
  choixDePays,
  CODE_PAYS,
  ErreurConfigurationAge,
  lireConfigurationAges,
  paysChoisi,
} from '@/lib/domain/age';

describe('configuration des âges minimaux', () => {
  it('donne des valeurs par défaut entre 13 et 16 ans, 16 ans pour un pays hors liste', () => {
    const config = lireConfigurationAges({});
    expect(config.autres).toBe(AGE_MAX_PERMIS);
    for (const pays of config.pays) {
      expect(pays.age).toBeGreaterThanOrEqual(13);
      expect(pays.age).toBeLessThanOrEqual(16);
      expect(pays.code).toMatch(CODE_PAYS);
    }
    expect(paysChoisi('CA-QC', config)?.age).toBe(14);
    expect(paysChoisi('FR', config)?.age).toBe(15);
    expect(paysChoisi('DE', config)?.age).toBe(16);
    expect(paysChoisi('US', config)?.age).toBe(13);
    expect(new Set(config.pays.map((p) => p.code)).size).toBe(config.pays.length);
  });

  it('applique les surcharges par pays et l’âge des autres pays', () => {
    const config = lireConfigurationAges({
      RUNAX_AGE_MINIMUM_PAR_PAYS: ' fr = 16 , US=14,, ',
      RUNAX_AGE_MINIMUM_AUTRES: '15',
    });
    expect(paysChoisi('FR', config)?.age).toBe(16);
    expect(paysChoisi('US', config)?.age).toBe(14);
    expect(paysChoisi('CA-QC', config)?.age).toBe(14);
    expect(paysChoisi(AUTRE_PAYS, config)).toEqual({ code: AUTRE_PAYS, nom: 'Autre pays', age: 15 });
  });

  it('refuse un âge hors de 13 à 16 ans, une valeur non entière et un pays inconnu', () => {
    expect(() => lireConfigurationAges({ RUNAX_AGE_MINIMUM_PAR_PAYS: 'FR=12' })).toThrow(ErreurConfigurationAge);
    expect(() => lireConfigurationAges({ RUNAX_AGE_MINIMUM_PAR_PAYS: 'FR=17' })).toThrow('hors des bornes');
    expect(() => lireConfigurationAges({ RUNAX_AGE_MINIMUM_PAR_PAYS: 'FR=14.5' })).toThrow('âge en années');
    expect(() => lireConfigurationAges({ RUNAX_AGE_MINIMUM_PAR_PAYS: 'ZZ=16' })).toThrow('inconnu');
    expect(() => lireConfigurationAges({ RUNAX_AGE_MINIMUM_PAR_PAYS: 'FR' })).toThrow(ErreurConfigurationAge);
    expect(() => lireConfigurationAges({ RUNAX_AGE_MINIMUM_AUTRES: '12' })).toThrow(ErreurConfigurationAge);
  });

  it('propose « Autre pays » en dernier et trouve un pays sans tenir compte de la casse', () => {
    const config = lireConfigurationAges({});
    const choix = choixDePays(config);
    expect(choix.at(-1)?.code).toBe(AUTRE_PAYS);
    expect(choix[0]?.code).toBe('CA-QC');
    expect(paysChoisi(' ca-qc ', config)?.code).toBe('CA-QC');
    expect(paysChoisi('XX', config)).toBeNull();
    expect(paysChoisi('', config)).toBeNull();
  });
});

describe('âge révolu', () => {
  it('compte les années révolues, anniversaire compris', () => {
    expect(ageRevolu('2011-12-13', '2026-12-13')).toBe(15);
    expect(ageRevolu('2011-12-14', '2026-12-13')).toBe(14);
    expect(ageRevolu('2012-01-01', '2026-12-13')).toBe(14);
  });

  it('une personne née un 29 février prend un an le 1er mars des années non bissextiles', () => {
    expect(ageRevolu('2012-02-29', '2026-02-28')).toBe(13);
    expect(ageRevolu('2012-02-29', '2026-03-01')).toBe(14);
    expect(ageRevolu('2012-02-29', '2028-02-29')).toBe(16);
  });

  it('refuse une date invalide, future ou invraisemblable', () => {
    expect(ageRevolu('2026-02-30', '2026-12-13')).toBeNull();
    expect(ageRevolu('13/12/2011', '2026-12-13')).toBeNull();
    expect(ageRevolu('', '2026-12-13')).toBeNull();
    expect(ageRevolu('2027-01-01', '2026-12-13')).toBeNull();
    expect(ageRevolu('1900-01-01', '2026-12-13')).toBeNull();
    expect(ageRevolu('2026-12-13', '2026-12-13')).toBe(0);
  });
});
