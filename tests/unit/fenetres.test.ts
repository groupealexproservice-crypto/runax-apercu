import { describe, expect, it } from 'vitest';
import { chargeSeance } from '@/lib/domain/charge';
import {
  chargeRecente,
  ecartVolume,
  repartitionIntensite,
  semainesDe,
  tendanceCharge,
  type SeanceSuivie,
} from '@/lib/domain/fenetres';

const AUJOURDHUI = '2026-12-18';

function seance(partiel: Partial<SeanceSuivie> & Pick<SeanceSuivie, 'date'>): SeanceSuivie {
  return { sport: 'course', distanceM: 1000, dureeS: 600, rpe: 5, doublonDe: null, ...partiel };
}

describe('fenêtres de performance', () => {
  it('place le jour frontière dans la fenêtre la plus ancienne et additionne la charge réelle', () => {
    const seances = [
      seance({ date: '2026-12-18', distanceM: 5000, dureeS: 1800, rpe: 5 }),
      seance({ date: '2026-12-11', distanceM: 8000, dureeS: 2400, rpe: 8 }),
      seance({ date: '2026-12-04', distanceM: 3000, dureeS: 1200, rpe: null }),
    ];
    const semaines = semainesDe(seances, AUJOURDHUI, 4);
    expect(semaines).toHaveLength(4);
    expect(semaines.at(-1)).toMatchObject({
      fin: '2026-12-18',
      distanceM: 5000,
      charge: chargeSeance(5, 1800),
      seances: 1,
    });
    expect(semaines.find((semaine) => semaine.fin === '2026-12-11')).toMatchObject({
      distanceM: 8000,
      charge: chargeSeance(8, 2400),
      seances: 1,
    });
    expect(semaines.find((semaine) => semaine.fin === '2026-12-04')).toMatchObject({
      distanceM: 3000,
      charge: null,
      chargeEtat: 'indisponible',
      sansRpe: 1,
    });
    expect(chargeRecente(seances, AUJOURDHUI)).toBe(chargeSeance(5, 1800));
  });

  it('répartition les efforts de la période et ignore une séance plus ancienne', () => {
    const bandes = repartitionIntensite(
      [
        seance({ date: '2026-12-18', rpe: 3, distanceM: 2000 }),
        seance({ date: '2026-12-17', rpe: 9, distanceM: 1000 }),
        seance({ date: '2026-12-16', rpe: null, distanceM: 500 }),
        seance({ date: '2025-01-01', rpe: 9, distanceM: 9000 }),
      ],
      AUJOURDHUI,
      8,
    );
    expect(bandes.find((bande) => bande.id === 'facile')).toMatchObject({ seances: 1, distanceM: 2000 });
    expect(bandes.find((bande) => bande.id === 'eleve')).toMatchObject({ seances: 1, distanceM: 1000 });
    expect(bandes.find((bande) => bande.id === 'sans-rpe')).toMatchObject({ seances: 1, distanceM: 500 });
    expect(bandes.find((bande) => bande.id === 'modere')?.seances).toBe(0);
  });

  it('qualifie la hausse, la baisse et l’absence de base', () => {
    const hausse = semainesDe(
      [seance({ date: '2026-12-18', rpe: 8, dureeS: 3600 }), seance({ date: '2026-12-11', rpe: 3, dureeS: 600 })],
      AUJOURDHUI,
      2,
    );
    expect(tendanceCharge(hausse).code).toBe('hausse');
    const baisse = semainesDe(
      [seance({ date: '2026-12-18', rpe: 3, dureeS: 600 }), seance({ date: '2026-12-11', rpe: 8, dureeS: 3600 })],
      AUJOURDHUI,
      2,
    );
    expect(tendanceCharge(baisse).code).toBe('baisse');
    expect(tendanceCharge(semainesDe([], AUJOURDHUI, 2)).code).toBe('insuffisant');
    const seule = semainesDe([seance({ date: '2026-12-18', rpe: 6, dureeS: 1200 })], AUJOURDHUI, 2);
    expect(tendanceCharge(seule).code).toBe('insuffisant');
    expect(tendanceCharge(seule).message).toMatch(/deuxième fenêtre/);
  });

  it('compare les minutes courues au volume déclaré', () => {
    const seances = [seance({ date: '2026-12-18', dureeS: 1800 })];
    expect(ecartVolume(90, seances, AUJOURDHUI)).toEqual({ viseMin: 90, faitMin: 30, ecartMin: -60 });
    expect(ecartVolume(null, seances, AUJOURDHUI).ecartMin).toBeNull();
  });
});
