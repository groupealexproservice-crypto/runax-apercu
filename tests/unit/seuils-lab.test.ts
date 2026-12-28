/** Seuils de laboratoire : lecture, refus et allures. Valeurs calculées à la main : allure (s/km) = 3600 ÷ km/h. */
import { describe, expect, it } from 'vitest';
import { formaterAllure } from '@/lib/domain/temps';
import {
  alluresDesSeuils,
  lireVitesseKmH,
  mesureAncienne,
  refusSeuils,
  VITESSE_MAX_KMH,
  VITESSE_MIN_KMH,
} from '@/lib/performance-lab/seuils';

const JOUR = '2026-12-26';
const TEST = { date: '2026-12-10', seuil1KmH: 12.5, seuil2KmH: 15 };

describe('seuils mesurés en laboratoire', () => {
  it.each([
    ['12,5', 12.5],
    [' 12.75 ', 12.75],
    ['9', 9],
    ['12,755', null],
    ['-12', null],
    ['12 km/h', null],
    ['1e1', null],
    ['', null],
  ])('lit « %s » : %s', (saisie, attendu) => expect(lireVitesseKmH(saisie)).toBe(attendu));

  it('les bornes sont celles des allures déjà admises : 12:00 et 2:30 par km', () => {
    expect([VITESSE_MIN_KMH, VITESSE_MAX_KMH]).toEqual([5, 24]);
    expect(refusSeuils({ ...TEST, seuil1KmH: 5, seuil2KmH: 24 }, JOUR)).toEqual({});
  });

  it('nomme chaque champ refusé, et l’ordre seulement quand les deux vitesses se lisent', () => {
    expect(refusSeuils(TEST, JOUR)).toEqual({});
    expect(refusSeuils({ ...TEST, date: JOUR }, JOUR)).toEqual({});
    expect(refusSeuils({ ...TEST, date: '2026-12-27' }, JOUR)).toEqual({ date: 'dateFuture' });
    expect(refusSeuils({ date: '', seuil1KmH: Number.NaN, seuil2KmH: 30 }, JOUR)).toEqual({
      date: 'date',
      seuil1KmH: 'vitesse',
      seuil2KmH: 'vitesse',
    });
    expect(refusSeuils({ ...TEST, seuil2KmH: 12.5 }, JOUR)).toEqual({ seuil2KmH: 'ordre' });
    expect(refusSeuils({ ...TEST, seuil1KmH: 4 }, JOUR)).toEqual({ seuil1KmH: 'vitesse' });
  });

  it('donne les allures des deux limites : 12,5 km/h, 4:48 ; 15 km/h, 4:00 ; 14,3 km/h, 4:12', () => {
    expect(alluresDesSeuils(TEST)).toEqual({ seuil1SKm: 288, seuil2SKm: 240 });
    const { seuil1SKm, seuil2SKm } = alluresDesSeuils({ seuil1KmH: 14.3, seuil2KmH: 16 });
    expect(seuil1SKm).toBeCloseTo(251.748, 3);
    expect([seuil1SKm, seuil2SKm].map(formaterAllure)).toEqual(['4:12 /km', '3:45 /km']);
  });

  it('une mesure est ancienne au-delà de 42 jours, pas le quarante-deuxième', () => {
    // Du 14 novembre au 26 décembre : 42 jours.
    expect(mesureAncienne('2026-11-14', JOUR)).toBe(false);
    expect(mesureAncienne('2026-11-13', JOUR)).toBe(true);
    expect(mesureAncienne(JOUR, JOUR)).toBe(false);
  });
});
