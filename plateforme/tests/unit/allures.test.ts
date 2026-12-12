import { describe, expect, it } from 'vitest';
import {
  allureDepuisVitesse,
  allureParKm,
  allureParMille,
  EXPOSANT_RIEGEL,
  formaterDuree,
  kmVersMille,
  lireDuree,
  milleVersKm,
  riegel,
  tempsDePassage,
  tempsPour,
  vitesseDepuisAllure,
} from '@/domain/allures';

describe('allures et vitesses', () => {
  it('10 km en 50:00 donne 5:00 /km, 12 km/h et 8:03 /mi', () => {
    const allure = allureParKm(10000, 3000);
    expect(allure).toBe(300);
    expect(vitesseDepuisAllure(allure)).toBe(12);
    expect(formaterDuree(allureParMille(10000, 3000))).toBe('8:03');
  });

  it('convertit dans les deux sens sans perte', () => {
    expect(allureDepuisVitesse(12)).toBe(300);
    expect(milleVersKm(kmVersMille(287))).toBeCloseTo(287, 10);
  });

  it('calcule le temps d’un marathon à 4:30 /km', () => {
    expect(formaterDuree(tempsPour(42195, 270))).toBe('3:09:53');
  });

  it('refuse les valeurs nulles ou négatives', () => {
    expect(() => allureParKm(0, 100)).toThrow(RangeError);
    expect(() => allureParKm(1000, -1)).toThrow(RangeError);
    expect(() => vitesseDepuisAllure(Number.NaN)).toThrow(RangeError);
  });
});

describe('prédiction de Riegel', () => {
  it('utilise l’exposant 1,06', () => {
    expect(EXPOSANT_RIEGEL).toBe(1.06);
  });

  it('20:00 au 5 km donne environ 41:42 au 10 km', () => {
    // 1200 × 2^1,06 = 2501,92 s
    expect(riegel(5000, 1200, 10000)).toBeCloseTo(2501.92, 2);
    expect(formaterDuree(riegel(5000, 1200, 10000))).toBe('41:42');
  });

  it('40:00 au 10 km donne environ 1:28:15 au semi-marathon', () => {
    // 2400 × 2,10975^1,06 = 5295,37 s
    expect(formaterDuree(riegel(10000, 2400, 21097.5))).toBe('1:28:15');
  });

  it('est neutre à distance égale et accepte un autre exposant', () => {
    expect(riegel(10000, 2400, 10000)).toBe(2400);
    expect(riegel(5000, 1200, 10000, 1)).toBe(2400);
  });
});

describe('temps de passage', () => {
  it('donne un passage par kilomètre et le temps final', () => {
    const p = tempsDePassage(5000, 240, 1000);
    expect(p.map((x) => x.metres)).toEqual([1000, 2000, 3000, 4000, 5000]);
    expect(p.at(-1)?.secondes).toBe(1200);
  });

  it('ajoute la distance finale quand elle tombe entre deux pas', () => {
    const p = tempsDePassage(21097.5, 300, 5000);
    expect(p.map((x) => x.metres)).toEqual([5000, 10000, 15000, 20000, 21097.5]);
  });
});

describe('saisie et affichage des durées', () => {
  it.each([
    ['45:30', 2730],
    ['1:23:45', 5025],
    ['3:45,5', 225.5],
    ['90', 90],
    [' 0:59 ', 59],
  ])('lit « %s »', (saisie, attendu) => {
    expect(lireDuree(saisie)).toBe(attendu);
  });

  it.each(['', 'abc', '1:60', '1:61:00', '0:00', '1::2', '-5', '1:2:3:4'])(
    'refuse « %s »',
    (saisie) => {
      expect(lireDuree(saisie)).toBeNull();
    },
  );

  it('formate sans jamais afficher 60 secondes', () => {
    expect(formaterDuree(59.6)).toBe('1:00');
    expect(formaterDuree(3599.6)).toBe('1:00:00');
    expect(formaterDuree(65.25, 2)).toBe('1:05.25');
    expect(formaterDuree(-1)).toBe('--:--');
  });
});
