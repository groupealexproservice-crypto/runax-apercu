import { describe, expect, it } from 'vitest';
import { construirePhases, dureeTotaleSec, etatMinuteur, validerIntervalles } from '@/lib/domain/intervalles';
import {
  CHRONO_INITIAL,
  demarrer,
  formaterChrono,
  lignesTours,
  marquerTour,
  mettreEnPause,
  reinitialiser,
  tempsEcouleMs,
} from '@/lib/domain/chrono';

describe('minuteur d’intervalles', () => {
  const plan = { effortSec: 60, recupSec: 30, repetitions: 3 };

  it('construit efforts et récupérations alternés, sans récupération finale', () => {
    const phases = construirePhases(plan);
    expect(phases.map((p) => [p.type, p.debutSec, p.finSec])).toEqual([
      ['effort', 0, 60],
      ['recuperation', 60, 90],
      ['effort', 90, 150],
      ['recuperation', 150, 180],
      ['effort', 180, 240],
    ]);
    expect(dureeTotaleSec(plan)).toBe(240);
  });

  it('sans récupération, enchaîne les efforts', () => {
    const phases = construirePhases({ effortSec: 30, recupSec: 0, repetitions: 4 });
    expect(phases).toHaveLength(4);
    expect(dureeTotaleSec({ effortSec: 30, recupSec: 0, repetitions: 4 })).toBe(120);
  });

  it('donne la phase en cours, le temps restant et les efforts qui restent', () => {
    const phases = construirePhases(plan);
    const debut = etatMinuteur(0, phases, plan.repetitions);
    expect(debut).toMatchObject({ statut: 'en-cours', restantSec: 60, repetitionsRestantes: 3 });
    const recup = etatMinuteur(75, phases, plan.repetitions);
    expect(recup).toMatchObject({ statut: 'en-cours', restantSec: 15 });
    if (recup.statut === 'en-cours') expect(recup.phase.type).toBe('recuperation');
    const deuxieme = etatMinuteur(100, phases, plan.repetitions);
    expect(deuxieme).toMatchObject({ statut: 'en-cours', repetitionsRestantes: 2 });
    expect(etatMinuteur(240, phases, plan.repetitions)).toEqual({ statut: 'termine' });
  });

  it('refuse les plans hors bornes', () => {
    expect(validerIntervalles({ effortSec: 2, recupSec: 0, repetitions: 3 })).toMatch(/5 secondes/);
    expect(validerIntervalles({ effortSec: 60, recupSec: 0, repetitions: 0 })).toMatch(/répétitions/);
    expect(validerIntervalles({ effortSec: 60, recupSec: 30, repetitions: 3 })).toBeNull();
    expect(() => construirePhases({ effortSec: 60, recupSec: 0, repetitions: 500 })).toThrow(RangeError);
  });
});

describe('chronomètre', () => {
  it('calcule le temps à partir des horodatages, en pause compris', () => {
    let e = demarrer(CHRONO_INITIAL, 1000);
    expect(tempsEcouleMs(e, 4500)).toBe(3500);
    e = mettreEnPause(e, 4500);
    expect(tempsEcouleMs(e, 9000)).toBe(3500);
    e = demarrer(e, 10000);
    expect(tempsEcouleMs(e, 10500)).toBe(4000);
  });

  it('ne compte pas deux fois un démarrage déjà en cours', () => {
    const e = demarrer(demarrer(CHRONO_INITIAL, 1000), 2000);
    expect(tempsEcouleMs(e, 3000)).toBe(2000);
  });

  it('marque des tours et calcule les temps de tour et les écarts', () => {
    let e = demarrer(CHRONO_INITIAL, 0);
    e = marquerTour(e, 10000);
    e = marquerTour(e, 25000);
    e = marquerTour(e, 38000);
    expect(e.tours).toEqual([10000, 25000, 38000]);
    expect(lignesTours(e.tours)).toEqual([
      { numero: 1, tempsCumuleMs: 10000, tempsTourMs: 10000, ecartPrecedentMs: null },
      { numero: 2, tempsCumuleMs: 25000, tempsTourMs: 15000, ecartPrecedentMs: 5000 },
      { numero: 3, tempsCumuleMs: 38000, tempsTourMs: 13000, ecartPrecedentMs: -2000 },
    ]);
    expect(reinitialiser()).toEqual(CHRONO_INITIAL);
  });

  it('affiche au centième, sans arrondir', () => {
    expect(formaterChrono(61235)).toBe('1:01,23');
    expect(formaterChrono(3723456)).toBe('1:02:03,45');
    expect(formaterChrono(0)).toBe('0:00,00');
  });
});
