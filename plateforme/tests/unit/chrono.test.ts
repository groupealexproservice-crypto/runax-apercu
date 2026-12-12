import { describe, expect, it } from 'vitest';
import {
  chronoInitial,
  demarrer,
  ecoule,
  formaterCentiemes,
  formaterEcart,
  pause,
  reinitialiser,
  tour,
} from '@/domain/chrono';

describe('chronomètre par horodatage', () => {
  it('compte le temps réel, même sans lecture intermédiaire', () => {
    const e = demarrer(chronoInitial, 1000);
    expect(ecoule(e, 61000)).toBe(60000);
  });

  it('ne compte pas les pauses', () => {
    let e = demarrer(chronoInitial, 0);
    e = pause(e, 5000);
    expect(ecoule(e, 50000)).toBe(5000);
    e = demarrer(e, 50000);
    expect(ecoule(e, 52500)).toBe(7500);
  });

  it('enregistre les tours avec l’écart au tour précédent', () => {
    let e = demarrer(chronoInitial, 0);
    e = tour(e, 80000);
    e = tour(e, 158000);
    e = tour(e, 240000);
    expect(e.tours.map((t) => t.dureeMs)).toEqual([80000, 78000, 82000]);
    expect(e.tours.map((t) => t.ecartMs)).toEqual([null, -2000, 4000]);
  });

  it('ignore un tour de durée nulle et se remet à zéro', () => {
    let e = demarrer(chronoInitial, 0);
    e = pause(e, 1000);
    e = tour(e, 2000);
    e = tour(e, 3000);
    expect(e.tours).toHaveLength(1);
    expect(reinitialiser()).toEqual(chronoInitial);
  });

  it('affiche au centième, tronqué', () => {
    expect(formaterCentiemes(0)).toBe('00:00.00');
    expect(formaterCentiemes(83459)).toBe('01:23.45');
    expect(formaterCentiemes(3723999)).toBe('1:02:03.99');
    expect(formaterEcart(-2000)).toBe('−00:02.00');
    expect(formaterEcart(1500)).toBe('+00:01.50');
  });
});
