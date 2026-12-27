import { describe, expect, it } from 'vitest';
import {
  allureDepuisTemps,
  DUREE_MAX_CALCUL_S,
  DUREE_MIN_CALCUL_S,
  formaterAllure,
  formaterTemps,
  parseTemps,
  passages,
  tempsDepuisAllure,
  vitesseKmh,
} from '@/lib/domain/temps';
import { DISTANCES_CALCUL, predireRiegel } from '@/lib/domain/riegel';
import { DUREE_MAX_S } from '@/lib/domain/sorties';

describe('temps et allures', () => {
  it('lit les temps usuels et refuse les saisies invalides', () => {
    expect(parseTemps('45:12')).toBe(2712);
    expect(parseTemps('1:23:45')).toBe(5025);
    expect(parseTemps('45')).toBe(45);
    expect(parseTemps('45,5')).toBe(45.5);
    expect(parseTemps('1:60')).toBeNull();
    expect(parseTemps('12:xx')).toBeNull();
    expect(parseTemps('')).toBeNull();
    expect(parseTemps('1:2:3:4')).toBeNull();
  });

  it('refuse les saisies qui débordent vers une durée non finie', () => {
    expect(parseTemps('9'.repeat(309))).toBeNull();
    expect(parseTemps(`${'9'.repeat(309)}:00:00`)).toBeNull();
    expect(parseTemps('9'.repeat(307))).toBeNull();
    expect(parseTemps('0')).toBeNull();
    expect(parseTemps('0,9')).toBeNull();
    expect(parseTemps('1')).toBe(1);
    expect(parseTemps('72:00:00')).toBe(259200);
    expect(parseTemps('72:00:01')).toBeNull();
    expect(parseTemps('259200')).toBe(259200);
    expect(parseTemps('259201')).toBeNull();
  });

  it('affiche les temps arrondis à la seconde', () => {
    expect(formaterTemps(5025)).toBe('1:23:45');
    expect(formaterTemps(2712)).toBe('45:12');
    expect(formaterTemps(59.6)).toBe('1:00');
    expect(formaterTemps(Number.NaN)).toBe('—');
  });

  it("affiche l'allure en min:s par km, avec retenue sur les secondes", () => {
    expect(formaterAllure(240)).toBe('4:00 /km');
    expect(formaterAllure(271.4)).toBe('4:31 /km');
    expect(formaterAllure(0)).toBe('—');
  });

  it('convertit entre temps, distance, allure et vitesse', () => {
    expect(allureDepuisTemps(5, 1200)).toBe(240);
    expect(tempsDepuisAllure(10, 300)).toBe(3000);
    expect(vitesseKmh(240)).toBe(15);
  });

  it('calcule les temps de passage à allure constante', () => {
    const p = passages(240, 2.5);
    expect(p).toEqual([
      { km: 1, tempsCumule: 240 },
      { km: 2, tempsCumule: 480 },
      { km: 2.5, tempsCumule: 600 },
    ]);
  });
});

describe('prédiction de Riegel (estimation)', () => {
  it('garde les bornes numériques du calculateur et toutes les distances de son catalogue représentables', () => {
    expect(DUREE_MAX_CALCUL_S).toBe(DUREE_MAX_S);
    for (const duree of [DUREE_MIN_CALCUL_S, DUREE_MAX_CALCUL_S]) {
      for (const source of DISTANCES_CALCUL) {
        for (const cible of DISTANCES_CALCUL) {
          const temps = predireRiegel(duree, source.km, cible.km);
          expect(temps).toBeGreaterThan(0);
          expect(Number.isSafeInteger(Math.round(temps))).toBe(true);
          expect(Number.isFinite(temps / cible.km)).toBe(true);
        }
      }
    }
  });

  it('reste identique sur la même distance', () => {
    expect(predireRiegel(2400, 10, 10)).toBe(2400);
  });

  it('estime 5 km à partir de 10 km en 40:00 (valeur de référence : environ 19:11)', () => {
    const t = predireRiegel(2400, 10, 5);
    expect(t).toBeGreaterThan(1150);
    expect(t).toBeLessThan(1153);
  });

  it('estime le marathon à partir de 10 km en 40:00 (environ 3:04)', () => {
    const t = predireRiegel(2400, 10, 42.195);
    expect(t).toBeGreaterThan(11030);
    expect(t).toBeLessThan(11055);
  });

  it('refuse les entrées non finies dans les trois paramètres', () => {
    for (const invalide of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => predireRiegel(invalide, 10, 5)).toThrow(RangeError);
      expect(() => predireRiegel(2400, invalide, 5)).toThrow(RangeError);
      expect(() => predireRiegel(2400, 10, invalide)).toThrow(RangeError);
    }
  });

  it('refuse les valeurs non positives', () => {
    expect(() => predireRiegel(0, 10, 5)).toThrow(RangeError);
  });
});
