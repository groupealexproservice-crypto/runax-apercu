import { describe, expect, it } from 'vitest';
import { lundiDe, syntheseCharge } from '@/lib/domain/performance';

describe('charge', () => {
  it('calcule le lundi d’une date civile, y compris un dimanche', () => {
    expect(lundiDe('2026-12-16')).toBe('2026-12-14');
    expect(lundiDe('2026-12-14')).toBe('2026-12-14');
    expect(lundiDe('2026-12-20')).toBe('2026-12-14');
    expect(lundiDe('2026-02-31')).toBeNull();
  });

  it('compare la semaine en cours à la précédente, sans diagnostic', () => {
    const vide = syntheseCharge([], '2026-12-18');
    expect(vide.charge).toBe('vide');

    const reprise = syntheseCharge([{ date: '2026-12-16', distanceM: 5000, dureeS: 1800 }], '2026-12-18');
    expect(reprise.charge).toBe('reprise');
    expect(reprise.semaineM).toBe(5000);
    expect(reprise.semainePrecedenteM).toBe(0);

    const hausse = syntheseCharge(
      [
        { date: '2026-12-10', distanceM: 10000, dureeS: 3600 },
        { date: '2026-12-16', distanceM: 20000, dureeS: 7200 },
      ],
      '2026-12-18',
    );
    expect(hausse.charge).toBe('hausse');
    expect(hausse.sorties).toBe(2);

    const baisse = syntheseCharge(
      [
        { date: '2026-12-10', distanceM: 20000, dureeS: 7200 },
        { date: '2026-12-16', distanceM: 5000, dureeS: 1800 },
      ],
      '2026-12-18',
    );
    expect(baisse.charge).toBe('baisse');
  });
});
