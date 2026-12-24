import { describe, expect, it } from 'vitest';
import { lundiDe, syntheseCharge } from '@/lib/domain/performance';
import { COURUE } from '../partages/stockages';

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

    const reprise = syntheseCharge([{ ...COURUE, date: '2026-12-16', distanceM: 5000, dureeS: 1800 }], '2026-12-18');
    expect(reprise.charge).toBe('reprise');
    expect(reprise.semaineM).toBe(5000);
    expect(reprise.semainePrecedenteM).toBe(0);

    const hausse = syntheseCharge(
      [
        { ...COURUE, date: '2026-12-10', distanceM: 10000, dureeS: 3600 },
        { ...COURUE, date: '2026-12-16', distanceM: 20000, dureeS: 7200 },
      ],
      '2026-12-18',
    );
    expect(hausse.charge).toBe('hausse');
    expect(hausse.sorties).toBe(2);

    const baisse = syntheseCharge(
      [
        { ...COURUE, date: '2026-12-10', distanceM: 20000, dureeS: 7200 },
        { ...COURUE, date: '2026-12-16', distanceM: 5000, dureeS: 1800 },
      ],
      '2026-12-18',
    );
    expect(baisse.charge).toBe('baisse');
  });

  it('compare une semaine commencée à la précédente arrêtée au même jour, pas à une semaine entière', () => {
    // Quarante kilomètres la semaine d'avant (lundi 5, mercredi 10, dimanche 25), cinq le lundi suivant : rien n'a baissé.
    const journal = [
      { ...COURUE, date: '2026-12-07', distanceM: 5000, dureeS: 1800 },
      { ...COURUE, date: '2026-12-09', distanceM: 10000, dureeS: 3600 },
      { ...COURUE, date: '2026-12-13', distanceM: 25000, dureeS: 9000 },
      { ...COURUE, date: '2026-12-14', distanceM: 5000, dureeS: 1800 },
    ];
    const lundi = syntheseCharge(journal, '2026-12-14');
    expect(lundi).toMatchObject({ semaineM: 5000, semainePrecedenteM: 40000, semainePrecedenteMemeJourM: 5000 });
    expect(lundi.charge).toBe('stable');
    // Le mercredi soir, sans autre sortie, la semaine est en dessous de la précédente au même jour (15 km).
    expect(syntheseCharge(journal, '2026-12-16')).toMatchObject({
      semainePrecedenteMemeJourM: 15000,
      charge: 'baisse',
    });
    // Le dimanche, les deux semaines sont entières.
    expect(syntheseCharge(journal, '2026-12-20').semainePrecedenteMemeJourM).toBe(40000);
    // Une première sortie avant celle de la semaine précédente n'est pas une « reprise » : on a couru cette semaine-là.
    const avance = [
      { ...COURUE, date: '2026-12-10', distanceM: 8000, dureeS: 2900 },
      { ...COURUE, date: '2026-12-14', distanceM: 5000, dureeS: 1800 },
    ];
    expect(syntheseCharge(avance, '2026-12-14').charge).toBe('hausse');
  });
});
